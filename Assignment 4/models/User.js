const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { getDatabaseStatus } = require('../config/db');
const { generateId, readData, writeData } = require('../data/fileStore');

const USERS_FILE = 'users.json';

// Mongoose User Schema
const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true
    },
    password: {
      type: String,
      required: true
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user'
    }
  },
  {
    timestamps: true
  }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

const MongoUser = mongoose.models.User || mongoose.model('User', userSchema);

// File-backed User Model with identical API
class FileUser {
  constructor(data) {
    this._id = data._id || data.id || generateId();
    this.id = this._id;
    this.username = data.username;
    this.email = (data.email || '').toLowerCase().trim();
    this.password = data.password;
    this.role = data.role || 'user';
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }

  async comparePassword(candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
  }

  static async findOne(query) {
    const users = readData(USERS_FILE);
    const found = users.find((u) => {
      if (query.email && u.email.toLowerCase() === query.email.toLowerCase()) return true;
      if (query._id && (u._id === query._id || u.id === query._id)) return true;
      if (query.id && (u._id === query.id || u.id === query.id)) return true;
      if (query.username && u.username === query.username) return true;
      return false;
    });
    return found ? new FileUser(found) : null;
  }

  static async findById(id) {
    return this.findOne({ _id: id });
  }

  static async find(query = {}) {
    const users = readData(USERS_FILE);
    let filtered = users;
    if (query.role) {
      filtered = filtered.filter((u) => u.role === query.role);
    }
    return filtered.map((u) => new FileUser(u));
  }

  static async create(userData) {
    const users = readData(USERS_FILE);
    const existing = users.find((u) => u.email.toLowerCase() === userData.email.toLowerCase());
    if (existing) {
      const error = new Error('User with this email already exists');
      error.code = 11000;
      throw error;
    }

    const hashedPassword = await bcrypt.hash(userData.password, 10);
    const now = new Date().toISOString();
    const newUser = new FileUser({
      _id: generateId(),
      username: userData.username,
      email: userData.email,
      password: hashedPassword,
      role: userData.role || 'user',
      createdAt: now,
      updatedAt: now
    });

    users.push(newUser);
    writeData(USERS_FILE, users);
    return newUser;
  }
}

// Unified export supporting both MongoDB and File Store
module.exports = {
  create: async (data) => {
    if (getDatabaseStatus().isMongoConnected) {
      return await MongoUser.create(data);
    }
    return await FileUser.create(data);
  },
  findOne: async (query) => {
    if (getDatabaseStatus().isMongoConnected) {
      return await MongoUser.findOne(query);
    }
    return await FileUser.findOne(query);
  },
  findById: async (id) => {
    if (getDatabaseStatus().isMongoConnected) {
      return await MongoUser.findById(id);
    }
    return await FileUser.findById(id);
  },
  find: async (query) => {
    if (getDatabaseStatus().isMongoConnected) {
      return await MongoUser.find(query);
    }
    return await FileUser.find(query);
  }
};
