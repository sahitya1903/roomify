// Price helpers, available in every view through app.locals
const GST_RATE = 0.18;

// 1500 -> "1,500" (Indian digit grouping)
function formatPrice(amount) {
    return Math.round(Number(amount) || 0).toLocaleString('en-IN');
}

// price including GST, rounded to whole rupees
function priceWithTax(amount) {
    return Math.round((Number(amount) || 0) * (1 + GST_RATE));
}

module.exports = { GST_RATE, formatPrice, priceWithTax };
