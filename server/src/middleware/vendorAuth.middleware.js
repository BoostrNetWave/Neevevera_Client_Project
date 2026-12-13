import jwt from 'jsonwebtoken';
import Vendor from '../models/Vendor.js';

export function signVendorToken(vendor) {
  return jwt.sign(
    {
      vendorId: vendor._id.toString(),
      type: 'vendor',
      tokenVersion: vendor.tokenVersion ?? 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function getVendorCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'lax' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

/**
 * protectVendor — verifies the vendorToken cookie or Bearer token.
 * Strictly checks decoded.type === 'vendor' so Admin tokens and Vendor
 * tokens cannot cross-authenticate.
 */
export async function protectVendor(req, res, next) {
  let token = req.cookies?.vendorToken;

  if (!token) {
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) token = auth.slice(7);
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Please sign in to access your vendor account.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type !== 'vendor' || !decoded.vendorId) {
      return res.status(401).json({ success: false, message: 'Invalid vendor session.' });
    }

    const vendor = await Vendor.findById(decoded.vendorId);
    if (!vendor) {
      return res.status(401).json({ success: false, message: 'Vendor account not found.' });
    }

    if ((decoded.tokenVersion ?? 0) !== (vendor.tokenVersion ?? 0)) {
      return res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
    }

    req.vendor = vendor;
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired vendor session. Please sign in again.' });
  }
}
