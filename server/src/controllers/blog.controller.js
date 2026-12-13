import Blog from '../models/Blog.js';
import NewsletterSubscriber from '../models/NewsletterSubscriber.js';
import { paginate } from '../utils/paginate.js';
import { notifyBlogPublished } from '../utils/emailNotifications.js';
import { claimDocMedia, syncDocMediaUsage, releaseDocMedia } from '../utils/mediaFields.js';
import { escapeRegex, pickFields, stripUnsafeHtml } from '../utils/sanitize.js';

const BLOG_MUTABLE_FIELDS = [
  'slug', 'title', 'type', 'category', 'content', 'excerpt', 'coverImage',
  'author', 'tags', 'podcastUrl', 'externalSource', 'isPublished', 'publishedAt',
];

export const getBlogs = async (req, res) => {
  const query = { isDeleted: false, isPublished: true };
  if (req.query.category) query.category = req.query.category;
  if (req.query.type)     query.type     = req.query.type;
  if (req.query.search) {
    const safeSearch = escapeRegex(req.query.search);
    if (safeSearch) query.title = { $regex: safeSearch, $options: 'i' };
  }
  const data = await paginate(Blog, query, req, { sort: { publishedAt: -1 } });
  res.json({ success: true, ...data });
};

export const getAdminBlogs = async (req, res) => {
  const query = {};
  if (req.query.isPublished !== undefined) query.isPublished = req.query.isPublished === 'true';
  if (req.query.isDeleted   !== undefined) query.isDeleted   = req.query.isDeleted   === 'true';
  const data = await paginate(Blog, query, req);
  res.json({ success: true, ...data });
};

export const getBlogBySlug = async (req, res) => {
  const blog = await Blog.findOne({ slug: req.params.slug, isDeleted: false, isPublished: true });
  if (!blog) return res.status(404).json({ success: false, message: 'Article not found.' });
  res.json({ success: true, data: blog });
};

export const getAdminBlogById = async (req, res) => {
  const blog = await Blog.findById(req.params.id);
  if (!blog) return res.status(404).json({ success: false, message: 'Article not found.' });
  res.json({ success: true, data: blog });
};

export const createBlog = async (req, res) => {
  const safeData = pickFields(req.body, BLOG_MUTABLE_FIELDS);
  if (typeof safeData.content === 'string') safeData.content = stripUnsafeHtml(safeData.content);
  const blog = await Blog.create({ ...safeData, createdBy: req.user._id, isDeleted: false });
  await claimDocMedia('Blog', blog);

  if (blog.isPublished) {
    const subs = await NewsletterSubscriber.find({ isActive: true }).select('email').lean();
    notifyBlogPublished(blog, subs.map(s => s.email));
  }

  res.status(201).json({ success: true, data: blog });
};

export const updateBlog = async (req, res) => {
  const current = await Blog.findById(req.params.id);
  if (!current || current.isDeleted) {
    return res.status(404).json({ success: false, message: 'Article not found.' });
  }
  if (req.body.lastKnownUpdatedAt &&
      new Date(current.updatedAt).getTime() !== new Date(req.body.lastKnownUpdatedAt).getTime()) {
    return res.status(409).json({
      success: false,
      error: 'This record was modified by another user since you loaded it.',
      updatedBy: current.updatedBy, updatedAt: current.updatedAt,
    });
  }
  const updateData = pickFields(req.body, BLOG_MUTABLE_FIELDS);
  if (typeof updateData.content === 'string') updateData.content = stripUnsafeHtml(updateData.content);

  if (updateData.isPublished && !current.publishedAt) updateData.publishedAt = new Date();

  const updated = await Blog.findByIdAndUpdate(
    req.params.id,
    { ...updateData, updatedBy: req.user._id },
    { returnDocument: 'after', runValidators: true }
  );

  await syncDocMediaUsage('Blog', current, updated);

  if (updated.isPublished && !current.isPublished) {
    const subs = await NewsletterSubscriber.find({ isActive: true }).select('email').lean();
    notifyBlogPublished(updated, subs.map(s => s.email));
  }

  res.json({ success: true, data: updated });
};

export const deleteBlog = async (req, res) => {
  const blog = await Blog.findById(req.params.id);
  if (!blog || blog.isDeleted) {
    return res.status(404).json({ success: false, message: 'Article not found.' });
  }

  if (blog.isPublished) {
    await Blog.findByIdAndUpdate(req.params.id, { isDeleted: true, updatedBy: req.user._id });
    await releaseDocMedia('Blog', blog);
    return res.json({ success: true, message: 'Article soft-deleted.' });
  } else {
    await Blog.findByIdAndDelete(req.params.id);
    await releaseDocMedia('Blog', blog);
    return res.json({ success: true, message: 'Draft permanently deleted.' });
  }
};
