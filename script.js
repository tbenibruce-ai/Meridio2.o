const API_URL = "http://localhost:3000/api";

// --- HYBRID DATABASE FALLBACKS (If Backend Server is Offline) ---
function getLocalDB() {
  let db = JSON.parse(localStorage.getItem("meridio_offline_db"));
  if (!db) {
    db = {
      users: {
        "jane@example.com": {
          username: "JaneDoeWrites",
          email: "jane@example.com",
          password: "password123",
          followers: ["alex_reads"],
          credits: 450.00
        }
      },
      publications: [
        {
          id: 1,
          title: "The Art of Minimalist Web Design",
          type: "article",
          tags: "Technology",
          content: "Minimalism in design is about stripping away non-essential elements to focus entirely on user experience...",
          author: "JaneDoeWrites",
          reads: 1200,
          likes: 84,
          date: "2 days ago"
        }
      ]
    };
    localStorage.setItem("meridio_offline_db", JSON.stringify(db));
  }
  return db;
}

function saveLocalDB(db) {
  localStorage.setItem("meridio_offline_db", JSON.stringify(db));
}

// Helper: Get Current Active User Session
function getSessionUser() {
  return JSON.parse(localStorage.getItem("currentUser"));
}

// --- SIGN UP INTERACTION (With offline auto-fallback) ---
async function handleSignUp(event) {
  event.preventDefault();
  const username = document.getElementById("username").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const response = await fetch(`${API_URL}/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password })
    });
    const data = await response.json();
    if (response.ok) {
      localStorage.setItem("currentUser", JSON.stringify(data.user));
      window.location.href = "dashboard.html";
      return;
    } else {
      alert(data.error || "Signup failed");
      return;
    }
  } catch (err) {
    console.warn("Backend offline. Registering account locally...");
    
    // Offline database signup logic
    const db = getLocalDB();
    if (db.users[email]) {
      alert("Email already registered offline.");
      return;
    }
    const usernameExists = Object.values(db.users).some(u => u.username.toLowerCase() === username.toLowerCase());
    if (usernameExists) {
      alert("Username is already taken.");
      return;
    }

    db.users[email] = {
      username: username,
      email: email,
      password: password,
      followers: [],
      credits: 0.00
    };
    saveLocalDB(db);

    localStorage.setItem("currentUser", JSON.stringify({ username, email }));
    window.location.href = "dashboard.html";
  }
}

// --- LOGIN INTERACTION (With offline auto-fallback) ---
async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const response = await fetch(`${API_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    const data = await response.json();
    if (response.ok) {
      localStorage.setItem("currentUser", JSON.stringify(data.user));
      window.location.href = "dashboard.html";
      return;
    } else {
      alert(data.error || "Login failed");
      return;
    }
  } catch (err) {
    console.warn("Backend offline. Checking local database...");
    
    const db = getLocalDB();
    const user = db.users[email];
    if (!user || user.password !== password) {
      alert("Invalid email or password (Local Check)");
      return;
    }

    localStorage.setItem("currentUser", JSON.stringify({ username: user.username, email: user.email }));
    window.location.href = "dashboard.html";
  }
}

// --- LOGOUT INTERACTION ---
function signOut() {
  localStorage.removeItem("currentUser");
  window.location.href = "index.html";
}

// --- PUBLISH NEW STORY (With offline auto-fallback) ---
async function publishPost(event) {
  if (event) event.preventDefault();
  const user = getSessionUser();
  if (!user) {
    alert("Please log in to publish your work.");
    window.location.href = "login.html";
    return;
  }

  const title = document.getElementById("title").value.trim();
  const type = document.getElementById("type").value;
  const tags = document.getElementById("tags").value.trim();
  const content = document.getElementById("content").value.trim();

  if (!title || !content) {
    alert("Both Title and Content drafts are required.");
    return;
  }

  try {
    const response = await fetch(`${API_URL}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, type, tags, content, author: user.username })
    });
    if (response.ok) {
      alert("🎉 Your work is now live on Meridio!");
      window.location.href = "dashboard.html";
      return;
    }
  } catch (err) {
    console.warn("Backend offline. Publishing story locally...");

    const db = getLocalDB();
    const newPub = {
      id: Date.now(),
      title,
      type,
      tags: tags || "General",
      content,
      author: user.username,
      reads: 0,
      likes: 0,
      date: "Just now"
    };

    db.publications.unshift(newPub);
    saveLocalDB(db);

    alert("🎉 Live locally! Your work has been saved to browser storage.");
    window.location.href = "dashboard.html";
  }
}

// --- RENDERING HOMEPAGE FEEDS ---
async function loadHomePublications(searchQuery = "") {
  const container = document.getElementById("featured-grid");
  if (!container) return;

  let publications = [];

  try {
    const url = searchQuery ? `${API_URL}/publications?search=${encodeURIComponent(searchQuery)}` : `${API_URL}/publications`;
    const response = await fetch(url);
    publications = await response.json();
  } catch (err) {
    console.warn("Backend offline. Pulling feed from local storage...");
    const db = getLocalDB();
    publications = [...db.publications];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      publications = publications.filter(p => 
        p.title.toLowerCase().includes(query) || 
        p.tags.toLowerCase().includes(query) ||
        p.author.toLowerCase().includes(query)
      );
    }
  }

  container.innerHTML = "";
  if (publications.length === 0) {
    container.innerHTML = `<p class="col-span-3 text-center text-gray-400 py-12">No publications match your search query.</p>`;
    return;
  }

  publications.forEach(pub => {
    const typeColor = pub.type === "book" ? "purple" : "pink";
    
    const card = document.createElement("div");
    card.className = `glass-panel p-6 rounded-3xl glass-card-hover border-l-4 cursor-pointer flex flex-col justify-between ${
      pub.type === 'book' ? 'border-l-purple-500' : 'border-l-pink-500'
    }`;

    card.innerHTML = `
      <div>
        <div class="flex justify-between items-center mb-4">
          <span class="text-xs font-bold px-3 py-1 bg-${typeColor}-500/20 text-${typeColor}-300 rounded-full border border-${typeColor}-500/30 capitalize">${pub.type}</span>
          <span class="text-xs text-blue-400 font-bold hover:underline author-link">@${pub.author}</span>
        </div>
        <h3 class="text-2xl font-bold mb-2 text-white">${pub.title}</h3>
        <p class="text-gray-300 text-sm mb-6 line-clamp-3 leading-relaxed">${pub.content}</p>
      </div>
      <div class="flex justify-between items-center text-xs text-gray-400 border-t border-white/10 pt-4">
        <span class="font-bold text-gray-300 reads-count"><i class="fa-regular fa-eye mr-1"></i> ${pub.reads} views</span>
        <span>Read Story →</span>
      </div>
    `;

    card.querySelector(".author-link").addEventListener("click", (e) => {
      e.stopPropagation();
      viewAuthorProfile(pub.author);
    });

    card.addEventListener("click", () => {
      openReadingModal(pub, card.querySelector(".reads-count"));
    });

    container.appendChild(card);
  });
}

// --- VIEW STORY MODAL & VIEW COUNTER TRIGGER ---
async function openReadingModal(pub, viewsElement) {
  try {
    const res = await fetch(`${API_URL}/publications/${pub.id}/view`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      if (viewsElement) viewsElement.innerHTML = `<i class="fa-regular fa-eye mr-1"></i> ${data.reads} views`;
    }
  } catch (err) {
    console.warn("Backend offline. Incrementing view counter locally...");
    const db = getLocalDB();
    const localPub = db.publications.find(p => p.id === pub.id);
    if (localPub) {
      localPub.reads += 1;
      // Increment author balance locally
      const authorAcc = Object.values(db.users).find(u => u.username === localPub.author);
      if (authorAcc) authorAcc.credits += 0.10;
      saveLocalDB(db);
      if (viewsElement) viewsElement.innerHTML = `<i class="fa-regular fa-eye mr-1"></i> ${localPub.reads} views`;
    }
  }

  const modal = document.createElement("div");
  modal.className = "fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50";
  modal.innerHTML = `
    <div class="glass-panel max-w-2xl w-full max-h-[80vh] overflow-y-auto p-8 rounded-3xl space-y-6 relative border-t-4 border-purple-500">
      <button class="absolute top-4 right-6 text-gray-400 hover:text-white text-2xl" onclick="this.closest('.fixed').remove()">×</button>
      <div class="space-y-2">
        <span class="text-xs font-bold px-3 py-1 bg-purple-500/20 text-purple-300 rounded-full border border-purple-500/30 capitalize">${pub.type}</span>
        <h2 class="text-3xl font-black text-white">${pub.title}</h2>
        <p class="text-sm text-blue-400 font-bold cursor-pointer" onclick="viewAuthorProfile('${pub.author}')">By @${pub.author}</p>
      </div>
      <p class="text-gray-200 text-base leading-relaxed whitespace-pre-wrap">${pub.content}</p>
    </div>
  `;
  document.body.appendChild(modal);
}

// --- DYNAMIC PROFILE & FOLLOW SYSTEM ---
async function viewAuthorProfile(username) {
  const current = getSessionUser();
  let author = null;

  try {
    const res = await fetch(`${API_URL}/profile/${username}`);
    author = await res.json();
  } catch (err) {
    console.warn("Backend offline. Pulling profile from local storage...");
    const db = getLocalDB();
    const targetUser = Object.values(db.users).find(u => u.username.toLowerCase() === username.toLowerCase());
    
    if (targetUser) {
      const userPubs = db.publications.filter(p => p.author === targetUser.username);
      const totalReads = userPubs.reduce((sum, p) => sum + p.reads, 0);

      author = {
        username: targetUser.username,
        followersCount: targetUser.followers.length,
        followersList: targetUser.followers,
        credits: targetUser.credits,
        totalReads: totalReads
      };
    }
  }

  if (!author) return;

  const isFollowing = current ? author.followersList.includes(current.username) : false;
  const followBtnHtml = current && current.username !== author.username
    ? `<button id="follow-btn" class="px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold border border-white/10 transition">${isFollowing ? 'Unfollow' : 'Follow'}</button>`
    : '';

  const modal = document.createElement("div");
  modal.className = "fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50";
  modal.innerHTML = `
    <div class="glass-panel max-w-md w-full p-8 rounded-3xl space-y-6 relative text-center">
      <button class="absolute top-4 right-6 text-gray-400 hover:text-white text-2xl" onclick="this.closest('.fixed').remove()">×</button>
      <div class="w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full mx-auto flex items-center justify-center text-4xl">🖋️</div>
      <div>
        <h2 class="text-2xl font-black text-white">@${author.username}</h2>
        <p class="text-gray-400 text-sm">Meridio Content Creator</p>
      </div>
      <div class="grid grid-cols-2 gap-4 border-y border-white/10 py-4">
        <div>
          <p class="text-xs uppercase text-gray-400">Total Views</p>
          <p class="text-2xl font-black" id="profile-reads">${author.totalReads}</p>
        </div>
        <div>
          <p class="text-xs uppercase text-gray-400">Followers</p>
          <p class="text-2xl font-black" id="profile-followers">${author.followersCount}</p>
        </div>
      </div>
      ${followBtnHtml}
    </div>
  `;
  document.body.appendChild(modal);

  const followBtn = modal.querySelector("#follow-btn");
  if (followBtn) {
    followBtn.addEventListener("click", () => toggleFollow(username, followBtn));
  }
}

async function toggleFollow(targetUsername, btnElement) {
  const current = getSessionUser();
  if (!current) return alert("Log in to follow authors!");

  try {
    const res = await fetch(`${API_URL}/profile/${targetUsername}/follow`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentUser: current.username })
    });
    const data = await res.json();
    if (res.ok) {
      btnElement.innerText = data.followed ? "Unfollow" : "Follow";
      document.getElementById("profile-followers").innerText = data.followersCount;
    }
  } catch (err) {
    console.warn("Backend offline. Updating followers locally...");
    const db = getLocalDB();
    const targetUser = Object.values(db.users).find(u => u.username.toLowerCase() === targetUsername.toLowerCase());
    
    if (targetUser) {
      const idx = targetUser.followers.indexOf(current.username);
      let followed = false;
      if (idx === -1) {
        targetUser.followers.push(current.username);
        followed = true;
      } else {
        targetUser.followers.splice(idx, 1);
      }
      saveLocalDB(db);
      btnElement.innerText = followed ? "Unfollow" : "Follow";
      document.getElementById("profile-followers").innerText = targetUser.followers.length;
    }
  }
}

// --- USER DASHBOARD RENDERING ---
async function loadDashboard() {
  const user = getSessionUser();
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  const welcomeText = document.getElementById("welcome-user");
  if (welcomeText) welcomeText.innerText = `Welcome back, ${user.username}!`;

  let totalReads = 0;
  let followersCount = 0;
  let credits = 0;
  let userPubs = [];

  try {
    const response = await fetch(`${API_URL}/profile/${user.username}`);
    const data = await response.json();
    if (response.ok) {
      totalReads = data.totalReads;
      followersCount = data.followersCount;
      credits = data.credits;
    }

    const pubsResponse = await fetch(`${API_URL}/publications?author=${user.username}`);
    userPubs = await pubsResponse.json();
  } catch (err) {
    console.warn("Backend offline. Pulling dashboard values from local database...");
    const db = getLocalDB();
    const targetUser = Object.values(db.users).find(u => u.username === user.username);
    
    if (targetUser) {
      userPubs = db.publications.filter(p => p.author === user.username);
      totalReads = userPubs.reduce((sum, p) => sum + p.reads, 0);
      followersCount = targetUser.followers.length;
      credits = targetUser.credits;
    }
  }

  // Update DOM metrics
  if (document.getElementById("stat-reads")) document.getElementById("stat-reads").innerText = Number(totalReads).toLocaleString();
  if (document.getElementById("stat-followers")) document.getElementById("stat-followers").innerText = Number(followersCount).toLocaleString();
  if (document.getElementById("stat-credits")) document.getElementById("stat-credits").innerText = Number(credits).toFixed(2);

  const listContainer = document.getElementById("publications-list");
  if (listContainer) {
    listContainer.innerHTML = "";
    if (userPubs.length === 0) {
      listContainer.innerHTML = `<p class="text-gray-400 text-center py-6">You haven't published anything yet.</p>`;
      return;
    }

    userPubs.forEach(pub => {
      const typeIcon = pub.type === "book" ? "📚" : "📄";
      listContainer.innerHTML += `
        <div class="glass-panel border-white/10 p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between glass-card-hover">
          <div class="flex items-center space-x-4 mb-4 md:mb-0">
            <div class="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center text-2xl border border-blue-400/30">${typeIcon}</div>
            <div>
              <h4 class="text-lg font-bold text-white">${pub.title}</h4>
              <p class="text-sm text-gray-300">Published ${pub.date} • <span class="capitalize text-blue-400 font-bold">${pub.type}</span></p>
            </div>
          </div>
          <div class="flex items-center justify-between md:justify-end space-x-6">
            <div class="text-right">
              <p class="text-base font-bold text-white">${pub.reads} views</p>
              <p class="text-xs text-gray-400">${pub.likes} Likes</p>
            </div>
          </div>
        </div>
      `;
    });
  }
}