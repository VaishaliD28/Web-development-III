const mongoose = require('mongoose');
const { getDatabaseStatus } = require('../config/db');
const { generateId, readData, writeData } = require('../data/fileStore');

const NOTES_FILE = 'notes.json';

// Mongoose Note Schema
const noteSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    content: {
      type: String,
      required: true
    },
    owner: {
      type: String,
      required: true,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

const MongoNote = mongoose.models.Note || mongoose.model('Note', noteSchema);

// File-backed Note Model with identical API
class FileNote {
  constructor(data) {
    this._id = data._id || generateId();
    this.title = data.title;
    this.content = data.content;
    this.owner = data.owner;
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }

  static async find(query = {}) {
    const notes = readData(NOTES_FILE);
    let filtered = notes;
    if (query.owner) {
      filtered = filtered.filter((n) => n.owner === query.owner);
    }
    return filtered.map((n) => new FileNote(n));
  }

  static async findById(id) {
    const notes = readData(NOTES_FILE);
    const found = notes.find((n) => n._id === id);
    return found ? new FileNote(found) : null;
  }

  static async create(noteData) {
    const notes = readData(NOTES_FILE);
    const now = new Date().toISOString();
    const newNote = new FileNote({
      _id: generateId(),
      title: noteData.title,
      content: noteData.content,
      owner: noteData.owner,
      createdAt: now,
      updatedAt: now
    });

    notes.push(newNote);
    writeData(NOTES_FILE, notes);
    return newNote;
  }

  static async findByIdAndUpdate(id, updateData, options = {}) {
    const notes = readData(NOTES_FILE);
    const index = notes.findIndex((n) => n._id === id);
    if (index === -1) return null;

    if (updateData.title !== undefined) notes[index].title = updateData.title;
    if (updateData.content !== undefined) notes[index].content = updateData.content;
    notes[index].updatedAt = new Date().toISOString();

    writeData(NOTES_FILE, notes);
    return new FileNote(notes[index]);
  }

  static async findByIdAndDelete(id) {
    const notes = readData(NOTES_FILE);
    const index = notes.findIndex((n) => n._id === id);
    if (index === -1) return null;

    const deleted = notes.splice(index, 1)[0];
    writeData(NOTES_FILE, notes);
    return new FileNote(deleted);
  }
}

// Unified export
module.exports = {
  find: async (query) => {
    if (getDatabaseStatus().isMongoConnected) {
      return await MongoNote.find(query);
    }
    return await FileNote.find(query);
  },
  findById: async (id) => {
    if (getDatabaseStatus().isMongoConnected) {
      return await MongoNote.findById(id);
    }
    return await FileNote.findById(id);
  },
  create: async (data) => {
    if (getDatabaseStatus().isMongoConnected) {
      return await MongoNote.create(data);
    }
    return await FileNote.create(data);
  },
  findByIdAndUpdate: async (id, updateData, options) => {
    if (getDatabaseStatus().isMongoConnected) {
      return await MongoNote.findByIdAndUpdate(id, updateData, options);
    }
    return await FileNote.findByIdAndUpdate(id, updateData, options);
  },
  findByIdAndDelete: async (id) => {
    if (getDatabaseStatus().isMongoConnected) {
      return await MongoNote.findByIdAndDelete(id);
    }
    return await FileNote.findByIdAndDelete(id);
  }
};
