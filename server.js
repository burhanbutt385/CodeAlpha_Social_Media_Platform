const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
const { sequelize, User, Post, Comment, Like, Follow } = require('./database');

const app = express();
const PORT = process.env.PORT || 3001; // Using 3001 to avoid conflict with Task 1
const SECRET_KEY = 'super_secret_social_key';

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- AUTHENTICATION MIDDLEWARE ---
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.sendStatus(401);
  
  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// --- AUTH ROUTES ---
app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ username, password: hashedPassword });
    res.status(201).json({ message: 'User registered successfully!' });
  } catch (error) {
    res.status(400).json({ error: 'Username might already exist.' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ where: { username } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) return res.status(401).json({ error: 'Invalid password' });
    
    const token = jwt.sign({ id: user.id, username: user.username }, SECRET_KEY);
    res.json({ token, username: user.username, id: user.id });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// --- POST ROUTES ---
app.get('/api/posts', async (req, res) => {
  try {
    const posts = await Post.findAll({
      include: [
        { model: User, attributes: ['id', 'username', 'profilePic'] },
        { model: Comment, include: [{ model: User, attributes: ['username'] }] },
        { model: Like }
      ],
      order: [['createdAt', 'DESC']]
    });
    res.json(posts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch posts' });
  }
});

app.post('/api/posts', authenticateToken, async (req, res) => {
  try {
    const { content, imageUrl } = req.body;
    const post = await Post.create({ content, imageUrl, UserId: req.user.id });
    res.status(201).json(post);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create post' });
  }
});

// --- INTERACTION ROUTES ---
app.post('/api/posts/:id/comment', authenticateToken, async (req, res) => {
  try {
    const { text } = req.body;
    const comment = await Comment.create({ text, PostId: req.params.id, UserId: req.user.id });
    res.status(201).json(comment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to add comment' });
  }
});

app.post('/api/posts/:id/like', authenticateToken, async (req, res) => {
  try {
    const existingLike = await Like.findOne({ where: { PostId: req.params.id, UserId: req.user.id } });
    if (existingLike) {
      await existingLike.destroy();
      return res.json({ message: 'Post unliked' });
    }
    await Like.create({ PostId: req.params.id, UserId: req.user.id });
    res.status(201).json({ message: 'Post liked' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to like post' });
  }
});

// --- USER PROFILE & FOLLOW ROUTES ---
app.get('/api/users/:id', async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: ['id', 'username', 'bio', 'profilePic'],
      include: [
        { model: Post, include: [{ model: Like }] },
        { model: User, as: 'Followers', attributes: ['id', 'username'] },
        { model: User, as: 'Following', attributes: ['id', 'username'] }
      ]
    });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

app.post('/api/users/:id/follow', authenticateToken, async (req, res) => {
  try {
    const targetUserId = req.params.id;
    if (targetUserId == req.user.id) return res.status(400).json({ error: 'Cannot follow yourself' });

    const targetUser = await User.findByPk(targetUserId);
    const currentUser = await User.findByPk(req.user.id);
    
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    const hasFollowed = await currentUser.hasFollowing(targetUser);
    if (hasFollowed) {
      await currentUser.removeFollowing(targetUser);
      res.json({ message: 'Unfollowed' });
    } else {
      await currentUser.addFollowing(targetUser);
      res.status(201).json({ message: 'Followed' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to follow user' });
  }
});

// --- INIT & RUN ---
sequelize.sync().then(() => {
  console.log('Database synced');
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Unable to sync database:', err);
});
