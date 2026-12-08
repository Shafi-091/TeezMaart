const express = require('express');
const {
  upsertProductWithVariants,
  deleteOrArchiveProduct,
  restoreProduct,
  adjustVariantStock
} = require('../controllers/productController');
const { authenticate, requireOwner } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, requireOwner);

router.post('/upsert', upsertProductWithVariants);
router.post('/:id/delete-or-archive', deleteOrArchiveProduct);
router.post('/:id/restore', restoreProduct);
router.post('/variants/:variantId/adjust-stock', adjustVariantStock);

module.exports = router;
