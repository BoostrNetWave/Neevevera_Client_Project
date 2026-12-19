import jwt from 'jsonwebtoken';
import Customer from '../models/Customer.js';

export function signCustomerToken(customer) {
  return jwt.sign(
    {
      customerId: customer._id.toString(),
      type: 'customer',
      tokenVersion: customer.tokenVersion ?? 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function getCustomerCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

/**
 * protectCustomer — verifies the customerToken cookie or Bearer token.
 * Strictly enforces decoded.type === 'customer' so Admin, Vendor, and
 * Customer tokens cannot cross-authenticate.
 */
export async function protectCustomer(req, res, next) {
  let token = req.cookies?.customerToken;

  if (!token) {
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) token = auth.slice(7);
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Please sign in to access your customer account.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type !== 'customer' || !decoded.customerId) {
      return res.status(401).json({ success: false, message: 'Invalid customer session.' });
    }

    const customer = await Customer.findById(decoded.customerId);
    if (!customer || customer.status === 'suspended') {
      return res.status(401).json({ success: false, message: 'Customer account not available.' });
    }

    if ((decoded.tokenVersion ?? 0) !== (customer.tokenVersion ?? 0)) {
      return res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
    }

    req.customer = customer;
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired session. Please sign in again.' });
  }
}
