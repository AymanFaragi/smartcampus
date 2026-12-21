module.exports = {
  '/api': {
    target: process.env.GATEWAY_URL || 'http://localhost:8081',
    secure: false,
    changeOrigin: true,
  },
};
