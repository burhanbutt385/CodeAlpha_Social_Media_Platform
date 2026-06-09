document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const postsContainer = document.getElementById('posts-container');
  const authModal = document.getElementById('auth-modal');
  const navLogin = document.getElementById('nav-login');
  const navLogout = document.getElementById('nav-logout');
  const navProfile = document.getElementById('nav-profile');
  const profileWidget = document.getElementById('profile-widget');
  const createPostBox = document.getElementById('create-post-box');
  const btnPost = document.getElementById('btn-post');
  const toastEl = document.getElementById('toast');
  const authForm = document.getElementById('auth-form');

  // State
  let isLoginMode = true;
  let currentUser = localStorage.getItem('social_username');
  let currentUserId = localStorage.getItem('social_userId');
  let token = localStorage.getItem('social_token');

  // Initialization
  checkAuth();
  fetchPosts();

  // Toast Notification
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), 3000);
  }

  // Auth Functions
  function checkAuth() {
    if (token) {
      navLogin.style.display = 'none';
      navLogout.style.display = 'inline-block';
      navProfile.style.display = 'inline-block';
      profileWidget.style.display = 'block';
      createPostBox.style.display = 'block';
      loadProfileWidget();
    } else {
      navLogin.style.display = 'inline-block';
      navLogout.style.display = 'none';
      navProfile.style.display = 'none';
      profileWidget.style.display = 'none';
      createPostBox.style.display = 'none';
    }
  }

  navLogout.addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.removeItem('social_token');
    localStorage.removeItem('social_username');
    localStorage.removeItem('social_userId');
    token = null; currentUser = null; currentUserId = null;
    checkAuth();
    showToast('Logged out successfully');
  });

  navLogin.addEventListener('click', (e) => {
    e.preventDefault();
    authModal.classList.add('active');
  });

  document.getElementById('close-auth').addEventListener('click', () => {
    authModal.classList.remove('active');
  });

  document.getElementById('switch-to-register').addEventListener('click', (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    document.getElementById('auth-title').textContent = isLoginMode ? 'Login' : 'Register';
    document.getElementById('auth-submit').textContent = isLoginMode ? 'Login' : 'Register';
    e.target.textContent = isLoginMode ? 'Register here' : 'Login here';
  });

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const endpoint = isLoginMode ? '/api/login' : '/api/register';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();

      if (res.ok) {
        if (isLoginMode) {
          localStorage.setItem('social_token', data.token);
          localStorage.setItem('social_username', data.username);
          localStorage.setItem('social_userId', data.id);
          token = data.token; currentUser = data.username; currentUserId = data.id;
          checkAuth();
          authModal.classList.remove('active');
          showToast('Welcome back, ' + username);
        } else {
          showToast('Registration successful! Please login.');
          document.getElementById('switch-to-register').click();
        }
        authForm.reset();
      } else {
        showToast(data.error || 'Authentication failed');
      }
    } catch (err) {
      showToast('Network error');
    }
  });

  async function loadProfileWidget() {
    if (!currentUserId) return;
    try {
      const res = await fetch(`/api/users/${currentUserId}`);
      const user = await res.json();
      document.getElementById('widget-name').textContent = user.username;
      document.getElementById('widget-bio').textContent = user.bio;
      document.getElementById('widget-pic').src = user.profilePic || 'https://via.placeholder.com/150';
      document.getElementById('widget-followers').textContent = user.Followers ? user.Followers.length : 0;
      document.getElementById('widget-following').textContent = user.Following ? user.Following.length : 0;
    } catch (err) {
      console.error(err);
    }
  }

  // Post Functions
  btnPost.addEventListener('click', async () => {
    const content = document.getElementById('post-content').value;
    const imageUrl = document.getElementById('post-image').value;
    if (!content) return showToast('Post cannot be empty');

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ content, imageUrl })
      });
      if (res.ok) {
        document.getElementById('post-content').value = '';
        document.getElementById('post-image').value = '';
        showToast('Posted successfully!');
        fetchPosts(); // Refresh feed
      }
    } catch (err) {
      showToast('Failed to post');
    }
  });

  async function fetchPosts() {
    try {
      const res = await fetch('/api/posts');
      const posts = await res.json();
      renderPosts(posts);
    } catch (err) {
      console.error('Error fetching posts:', err);
    }
  }

  function renderPosts(posts) {
    postsContainer.innerHTML = posts.map(post => {
      const isLiked = token && post.Likes && post.Likes.some(like => like.UserId == currentUserId);
      const likeCount = post.Likes ? post.Likes.length : 0;
      const commentCount = post.Comments ? post.Comments.length : 0;

      return `
        <div class="post-card" id="post-${post.id}">
          <div class="post-header">
            <img src="${post.User.profilePic || 'https://via.placeholder.com/40'}" alt="User" class="avatar-sm">
            <div>
              <h4>${post.User.username}</h4>
              <small class="text-muted">${new Date(post.createdAt).toLocaleString()}</small>
            </div>
          </div>
          <div class="post-text">${post.content}</div>
          ${post.imageUrl ? `<img src="${post.imageUrl}" class="post-image" alt="Post attachment">` : ''}
          <div class="post-footer">
            <button class="btn-like ${isLiked ? 'liked' : ''}" onclick="toggleLike(${post.id})">
              <i class="fa${isLiked ? 's' : 'r'} fa-heart"></i> <span id="like-count-${post.id}">${likeCount}</span>
            </button>
            <button onclick="toggleComments(${post.id})">
              <i class="far fa-comment"></i> ${commentCount}
            </button>
          </div>
          
          <div class="comments-section" id="comments-${post.id}">
            ${post.Comments ? post.Comments.map(c => `
              <div class="comment">
                <strong>${c.User.username}:</strong> ${c.text}
              </div>
            `).join('') : ''}
            
            ${token ? `
              <div class="add-comment">
                <input type="text" id="comment-input-${post.id}" placeholder="Add a comment...">
                <button class="btn-primary" onclick="addComment(${post.id})">Post</button>
              </div>
            ` : '<p class="text-muted" style="margin-top:10px;">Log in to comment.</p>'}
          </div>
        </div>
      `;
    }).join('');
  }

  window.toggleLike = async function(postId) {
    if (!token) return showToast('Please login to like');
    try {
      const res = await fetch(`/api/posts/${postId}/like`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchPosts(); // Refresh to update hearts
    } catch (err) {
      showToast('Error liking post');
    }
  };

  window.toggleComments = function(postId) {
    const commentsSec = document.getElementById(`comments-${postId}`);
    commentsSec.classList.toggle('active');
  };

  window.addComment = async function(postId) {
    const input = document.getElementById(`comment-input-${postId}`);
    const text = input.value;
    if (!text) return;

    try {
      const res = await fetch(`/api/posts/${postId}/comment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ text })
      });
      if (res.ok) fetchPosts();
    } catch (err) {
      showToast('Error adding comment');
    }
  };

});
