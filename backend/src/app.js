const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { uploadsRoot } = require('./utils/upload');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || '*',
    credentials: false
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(uploadsRoot));
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
