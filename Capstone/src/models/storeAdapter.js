const fs = require('fs');
const path = require('path');
const os = require('os');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const BUNDLED_DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DATA_DIR = isServerless ? path.join(os.tmpdir(), 'bookmyshow-data') : BUNDLED_DATA_DIR;

try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
} catch (_) {}

// If running in serverless, copy initial bundled seed files to writable /tmp
if (isServerless && fs.existsSync(BUNDLED_DATA_DIR)) {
  try {
    const files = fs.readdirSync(BUNDLED_DATA_DIR);
    for (const f of files) {
      const src = path.join(BUNDLED_DATA_DIR, f);
      const dest = path.join(DATA_DIR, f);
      if (!fs.existsSync(dest) && fs.statSync(src).isFile()) {
        try {
          fs.copyFileSync(src, dest);
        } catch (_) {}
      }
    }
  } catch (_) {}
}

function generateId() {
  const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const random = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return timestamp + random;
}

class JsonStore {
  constructor(collectionName) {
    this.collectionName = collectionName;
    this.filePath = path.join(DATA_DIR, `${collectionName}.json`);
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, JSON.stringify([]), 'utf8');
    }
  }

  _read() {
    try {
      if (!fs.existsSync(this.filePath)) return [];
      const data = fs.readFileSync(this.filePath, 'utf8');
      return JSON.parse(data || '[]');
    } catch (_) {
      return [];
    }
  }

  _write(data) {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
      console.error(`Error saving ${this.collectionName}:`, err.message);
    }
  }

  _wrapDoc(raw) {
    if (!raw) return null;
    const doc = { ...raw };
    doc._id = doc._id || doc.id;
    doc.id = doc._id;

    if (this.collectionName === 'users') {
      doc.comparePassword = async function (candidatePassword) {
        if (!doc.password) return false;
        return bcrypt.compare(candidatePassword, doc.password);
      };
    }

    doc.save = async () => {
      const items = this._read();
      const idx = items.findIndex((i) => i._id === doc._id);
      if (idx !== -1) {
        items[idx] = { ...doc };
        this._write(items);
      }
      return doc;
    };

    return doc;
  }

  _match(item, query) {
    for (const key of Object.keys(query)) {
      const qVal = query[key];
      const iVal = item[key];

      if (key === '_id' || key === 'id') {
        if (item._id !== qVal && item.id !== qVal) return false;
        continue;
      }

      if (qVal && typeof qVal === 'object' && !Array.isArray(qVal)) {
        if (qVal.$regex) {
          const flags = qVal.$options || 'i';
          const re = new RegExp(qVal.$regex, flags);
          if (!re.test(String(iVal || ''))) return false;
          continue;
        }
        if (qVal.$in && Array.isArray(qVal.$in)) {
          if (!qVal.$in.includes(iVal)) return false;
          continue;
        }
        if (qVal.$gte !== undefined && (iVal === undefined || iVal < qVal.$gte)) return false;
        if (qVal.$lte !== undefined && (iVal === undefined || iVal > qVal.$lte)) return false;
      } else {
        if (iVal !== qVal) return false;
      }
    }
    return true;
  }

  find(query = {}) {
    const items = this._read();
    let results = items.filter((item) => this._match(item, query));
    return this._createQuery(results.map((i) => this._wrapDoc(i)));
  }

  findOne(query = {}) {
    const items = this._read();
    const found = items.find((item) => this._match(item, query));
    if (!found) return this._createQuery(null, true);
    const wrapped = this._wrapDoc(found);
    return this._createQuery(wrapped, true);
  }

  findById(id) {
    return this.findOne({ _id: id ? id.toString() : null });
  }

  async create(data) {
    const items = this._read();
    const doc = {
      _id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...data
    };

    if (this.collectionName === 'users' && doc.password) {
      if (!doc.password.startsWith('$2a$') && !doc.password.startsWith('$2b$')) {
        const salt = await bcrypt.genSalt(10);
        doc.password = await bcrypt.hash(doc.password, salt);
      }
    }

    items.push(doc);
    this._write(items);
    return this._wrapDoc(doc);
  }

  async insertMany(dataList) {
    const created = [];
    for (const item of dataList) {
      created.push(await this.create(item));
    }
    return created;
  }

  async findByIdAndUpdate(id, update, options = {}) {
    const items = this._read();
    const idx = items.findIndex((i) => i._id === id || i.id === id);
    if (idx === -1) return null;

    let target = { ...items[idx] };
    if (update.$set) {
      target = { ...target, ...update.$set };
    }
    if (update.$push) {
      for (const [k, v] of Object.entries(update.$push)) {
        target[k] = target[k] || [];
        if (v && v.$each && Array.isArray(v.$each)) {
          target[k].push(...v.$each);
        } else {
          target[k].push(v);
        }
      }
    }
    if (update.$inc) {
      for (const [k, v] of Object.entries(update.$inc)) {
        target[k] = (target[k] || 0) + v;
      }
    }
    for (const [k, v] of Object.entries(update)) {
      if (!k.startsWith('$')) {
        target[k] = v;
      }
    }
    target.updatedAt = new Date().toISOString();
    items[idx] = target;
    this._write(items);
    return this._wrapDoc(target);
  }

  async findByIdAndDelete(id) {
    const items = this._read();
    const idx = items.findIndex((i) => i._id === id || i.id === id);
    if (idx === -1) return null;
    const removed = items.splice(idx, 1)[0];
    this._write(items);
    return this._wrapDoc(removed);
  }

  async countDocuments(query = {}) {
    const items = this._read();
    return items.filter((item) => this._match(item, query)).length;
  }

  async deleteMany(query = {}) {
    const items = this._read();
    if (Object.keys(query).length === 0) {
      this._write([]);
      return { deletedCount: items.length };
    }
    const remaining = items.filter((item) => !this._match(item, query));
    this._write(remaining);
    return { deletedCount: items.length - remaining.length };
  }

  _createQuery(data, isSingle = false) {
    const self = this;
    const queryObj = {
      _data: data,
      populate: function (field) {
        if (!this._data) return this;
        let relatedStoreName = null;
        if (field === 'user') relatedStoreName = 'users';
        if (field === 'show') relatedStoreName = 'shows';

        if (relatedStoreName) {
          const relStore = new JsonStore(relatedStoreName);
          const allRel = relStore._read();
          const popOne = (item) => {
            if (!item) return item;
            const refId = item[field];
            if (refId && typeof refId === 'string') {
              const matched = allRel.find((r) => r._id === refId || r.id === refId);
              if (matched) {
                item[field] = { ...matched, id: matched._id };
              }
            }
            return item;
          };

          if (Array.isArray(this._data)) {
            this._data = this._data.map((item) => popOne(item));
          } else {
            this._data = popOne(this._data);
          }
        }
        return this;
      },
      sort: function (sortCriteria) {
        if (!Array.isArray(this._data)) return this;
        const key = Object.keys(sortCriteria)[0];
        const dir = sortCriteria[key];
        this._data.sort((a, b) => {
          if (a[key] < b[key]) return dir === 1 ? -1 : 1;
          if (a[key] > b[key]) return dir === 1 ? 1 : -1;
          return 0;
        });
        return this;
      },
      select: function (fields) {
        // Exclude / include fields
        return this;
      },
      then: function (resolve, reject) {
        return Promise.resolve(this._data).then(resolve, reject);
      },
      catch: function (reject) {
        return Promise.resolve(this._data).catch(reject);
      }
    };
    return queryObj;
  }
}

function createModel(name, collectionName, mongooseModel) {
  const jsonStore = new JsonStore(collectionName);

  return new Proxy(mongooseModel, {
    get(target, prop) {
      if (mongoose.connection && mongoose.connection.readyState === 1) {
        return target[prop];
      }
      if (typeof jsonStore[prop] === 'function') {
        return jsonStore[prop].bind(jsonStore);
      }
      return target[prop];
    }
  });
}

module.exports = {
  JsonStore,
  createModel
};
