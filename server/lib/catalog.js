const APPAREL_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const SHOE_SIZES = ["6", "7", "8", "9", "10", "11", "12"];

// Products seeded before sizes existed get a default size run by category,
// so there is no need to re-seed (which would change every product ID).
function sizesFor(product) {
  if (Array.isArray(product.sizes) && product.sizes.length) return product.sizes;
  return product.category === "Shoes" ? SHOE_SIZES : APPAREL_SIZES;
}

function serializeProduct(product) {
  return {
    ...product,
    _id: product._id.toString(),
    sizes: sizesFor(product),
    images: Array.isArray(product.images) && product.images.length ? product.images : [product.image],
  };
}

module.exports = { sizesFor, serializeProduct };
