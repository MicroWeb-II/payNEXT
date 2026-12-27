exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE users DROP CONSTRAINT users_role_check;
    ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'merchant', 'admin'));
  `);
};

// Reassign any merchants before rolling back to the two-role schema.
exports.down = (pgm) => {
  pgm.sql(`
    ALTER TABLE users DROP CONSTRAINT users_role_check;
    ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'));
  `);
};
