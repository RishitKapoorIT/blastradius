process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ||= 'test-jwt-secret-for-jest';
process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/blastradius-test';
