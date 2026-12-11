import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.jwtSecret,
    { expiresIn: '7d' }
  );
}

function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      const err = new Error('An account with this email already exists');
      err.status = 409;
      return next(err);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'developer',
    });

    const token = signToken(user);
    return res.status(201).json({ token, user: formatUser(user) });
  } catch (error) {
    if (error.code === 11000) {
      const err = new Error('An account with this email already exists');
      err.status = 409;
      return next(err);
    }
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      const err = new Error('Invalid email or password');
      err.status = 401;
      return next(err);
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      const err = new Error('Invalid email or password');
      err.status = 401;
      return next(err);
    }

    const token = signToken(user);
    return res.status(200).json({ token, user: formatUser(user) });
  } catch (error) {
    return next(error);
  }
}

export async function me(req, res) {
  return res.status(200).json({ user: formatUser(req.user) });
}
