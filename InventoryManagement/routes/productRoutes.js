const express = require('express');
const router = express.Router();
const Product = require('../models/Product');

// 1. Create Product
router.post('/', async (req, res) => {
    try {
        const product = await Product.create(req.body);
        res.status(201).json(product);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// 2. Get All Products with Filtering, Sorting and Pagination
router.get('/', async (req, res) => {
    try {
        const {
            category,
            search,
            sort,
            page = 1,
            limit = 10
        } = req.query;

        let filter = {};

        if (category) {
            filter.category = category;
        }

        if (search) {
            filter.name = { $regex: search, $options: 'i' };
        }

        const products = await Product.find(filter)
            .sort(sort ? sort : 'name')
            .skip((Number(page) - 1) * Number(limit))
            .limit(Number(limit));

        const total = await Product.countDocuments(filter);

        res.json({
            total,
            page: Number(page),
            totalPages: Math.ceil(total / Number(limit)),
            count: products.length,
            products
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// 3. Get Low Stock Products
router.get('/low-stock', async (req, res) => {
    try {
        const products = await Product.find({
            $expr: { $lte: ['$quantity', '$reorderLevel'] }
        });

        res.json({
            count: products.length,
            lowStockItems: products
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// 4. Category Wise Inventory Summary
router.get('/category-summary', async (req, res) => {
    try {
        const summary = await Product.aggregate([
            {
                $group: {
                    _id: '$category',
                    totalProducts: { $sum: 1 },
                    totalQuantity: { $sum: '$quantity' },
                    totalValue: {
                        $sum: {
                            $multiply: ['$price', '$quantity']
                        }
                    }
                }
            }
        ]);

        res.json(summary);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// 5. Get Single Product by ID
router.get('/:id', async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({
                message: 'Product not found'
            });
        }

        res.json(product);

    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// 6. Update Product
router.put('/:id', async (req, res) => {
    try {
        const product = await Product.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!product) {
            return res.status(404).json({
                message: 'Product not found'
            });
        }

        res.json(product);

    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// 7. Delete Product
router.delete('/:id', async (req, res) => {
    try {
        const product = await Product.findByIdAndDelete(req.params.id);

        if (!product) {
            return res.status(404).json({
                message: 'Product not found'
            });
        }

        res.json({ message: 'Product deleted successfully' });

    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// 8. Restock Product
router.patch('/:id/restock', async (req, res) => {
    try {
        const amount = Number(req.body.quantity);

        if (!Number.isInteger(amount) || amount <= 0) {
            return res.status(400).json({
                message: 'Enter a valid positive quantity'
            });
        }

        const product = await Product.findByIdAndUpdate(
            req.params.id,
            { $inc: { quantity: amount } },
            { new: true, runValidators: true }
        );

        if (!product) {
            return res.status(404).json({
                message: 'Product not found'
            });
        }

        res.json(product);

    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// 9. Sale Product
router.patch('/:id/sale', async (req, res) => {
    try {
        const amount = Number(req.body.quantity);

        if (!Number.isInteger(amount) || amount <= 0) {
            return res.status(400).json({
                message: 'Enter a valid positive quantity'
            });
        }

        const product = await Product.findOneAndUpdate(
            {
                _id: req.params.id,
                quantity: { $gte: amount }
            },
            { $inc: { quantity: -amount } },
            { new: true }
        );

        if (!product) {
            return res.status(400).json({
                message: 'Product not found or insufficient stock'
            });
        }

        res.json(product);

    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

module.exports = router;
