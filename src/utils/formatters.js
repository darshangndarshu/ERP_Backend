const formatCurrencyINR = (amount) => {
  const num = Number(amount || 0);
  return `₹ ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatShortDate = (dateValue) => {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

const formatTimeAgo = (dateValue) => {
  const diffMs = Date.now() - new Date(dateValue).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
  return formatShortDate(dateValue);
};

const parseDateOnly = (dateStr) => {
  const d = dateStr ? new Date(dateStr) : new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

const toPlainNumber = (decimalValue) => {
  if (decimalValue === null || decimalValue === undefined) return 0;
  return Number(decimalValue);
};

module.exports = {
  formatCurrencyINR,
  formatShortDate,
  formatTimeAgo,
  parseDateOnly,
  toPlainNumber,
};
