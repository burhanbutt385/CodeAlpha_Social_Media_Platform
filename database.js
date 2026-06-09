const { Sequelize, DataTypes } = require('sequelize');

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: './database.sqlite',
  logging: false
});

// Models
const User = sequelize.define('User', {
  username: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
  bio: { type: DataTypes.TEXT, defaultValue: 'New to the platform!' },
  profilePic: { type: DataTypes.STRING, defaultValue: 'https://via.placeholder.com/150' }
});

const Post = sequelize.define('Post', {
  content: { type: DataTypes.TEXT, allowNull: false },
  imageUrl: { type: DataTypes.STRING }
});

const Comment = sequelize.define('Comment', {
  text: { type: DataTypes.STRING, allowNull: false }
});

const Like = sequelize.define('Like', {});

const Follow = sequelize.define('Follow', {});

// Relationships
User.hasMany(Post);
Post.belongsTo(User);

User.hasMany(Comment);
Comment.belongsTo(User);

Post.hasMany(Comment);
Comment.belongsTo(Post);

// Likes
User.hasMany(Like);
Like.belongsTo(User);

Post.hasMany(Like);
Like.belongsTo(Post);

// Followers (Self-referential M:M relationship)
User.belongsToMany(User, { as: 'Followers', through: Follow, foreignKey: 'followingId', otherKey: 'followerId' });
User.belongsToMany(User, { as: 'Following', through: Follow, foreignKey: 'followerId', otherKey: 'followingId' });

module.exports = { sequelize, User, Post, Comment, Like, Follow };
