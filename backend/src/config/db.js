const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Error: ${error.message}`);
    // If we are in development and DB connection fails, we can still run without it for UI testing
    if (process.env.NODE_ENV === 'development') {
      console.warn('Proceeding without real MongoDB connection. Some features will use mock data.');
    } else {
      process.exit(1);
    }
  }
};

module.exports = connectDB;
