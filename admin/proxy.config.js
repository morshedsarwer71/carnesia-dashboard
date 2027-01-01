// "npm start" sends these addresses to the API on this computer.
const target = process.env.API_URL || 'http://127.0.0.1:5000';

module.exports = {
  '/api': { target, changeOrigin: true },
  '/Images': { target, changeOrigin: true },
};
