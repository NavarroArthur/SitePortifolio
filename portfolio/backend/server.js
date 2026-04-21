require('dotenv').config();
const express  = require('express');
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const cors     = require('cors');

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));

// ─── DB CONNECTION ──────────────────────────────────────
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://mongodb:27017/portfolio';
mongoose.connect(MONGODB_URI)
  .then(() => console.log('✔ MongoDB connected'))
  .catch(err => { console.error('✘ MongoDB error:', err); process.exit(1); });

// ─── MODELS ─────────────────────────────────────────────
const UserSchema = new mongoose.Schema({
  username:  { type: String, required: true, unique: true, trim: true },
  email:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:  { type: String, required: true },
  role:      { type: String, enum: ['user', 'admin'], default: 'user' },
  active:    { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  lastLogin: { type: Date }
});

const User = mongoose.model('User', UserSchema);

// ─── HELPERS ─────────────────────────────────────────────
const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production';

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role, username: user.username },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function safeUser(user) {
  return {
    id:        user._id,
    username:  user.username,
    email:     user.email,
    role:      user.role,
    active:    user.active,
    createdAt: user.createdAt,
    lastLogin: user.lastLogin
  };
}

// ─── MIDDLEWARE ──────────────────────────────────────────
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer '))
    return res.status(401).json({ error: 'Token não fornecido.' });

  try {
    req.user = jwt.verify(header.split(' ')[1], JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido ou expirado.' });
  }
}

function adminOnly(req, res, next) {
  auth(req, res, () => {
    if (req.user.role !== 'admin')
      return res.status(403).json({ error: 'Acesso restrito a admins.' });
    next();
  });
}

// ─── SEED: cria admin padrão se não existir ──────────────
async function seedAdmin() {
  const exists = await User.findOne({ role: 'admin' });
  if (!exists) {
    const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@1234', 12);
    await User.create({
      username: process.env.ADMIN_USERNAME || 'admin',
      email:    process.env.ADMIN_EMAIL    || 'admin@portfolio.dev',
      password: hash,
      role:     'admin'
    });
    console.log('✔ Admin padrão criado  →  user: admin / senha: Admin@1234');
  }
}

// ─── ROUTES: AUTH ────────────────────────────────────────

// POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password)
      return res.status(400).json({ error: 'Preencha todos os campos.' });

    if (password.length < 6)
      return res.status(400).json({ error: 'Senha deve ter pelo menos 6 caracteres.' });

    const exists = await User.findOne({ $or: [{ email }, { username }] });
    if (exists)
      return res.status(409).json({ error: 'Email ou username já cadastrado.' });

    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({ username, email, password: hash });

    res.status(201).json({ token: signToken(user), user: safeUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'Email e senha são obrigatórios.' });

    const user = await User.findOne({ email });
    if (!user || !user.active)
      return res.status(401).json({ error: 'Credenciais inválidas.' });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid)
      return res.status(401).json({ error: 'Credenciais inválidas.' });

    user.lastLogin = new Date();
    await user.save();

    res.json({ token: signToken(user), user: safeUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// GET /api/auth/me
app.get('/api/auth/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });
    res.json(safeUser(user));
  } catch {
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// POST /api/auth/logout  (client-side — só para logging)
app.post('/api/auth/logout', auth, (req, res) => {
  res.json({ message: 'Logout registrado.' });
});

// ─── ROUTES: ADMIN ───────────────────────────────────────

// GET /api/admin/users
app.get('/api/admin/users', adminOnly, async (req, res) => {
  const users = await User.find().select('-password').sort({ createdAt: -1 });
  res.json(users);
});

// PATCH /api/admin/users/:id  — promover/rebaixar / ativar/desativar
app.patch('/api/admin/users/:id', adminOnly, async (req, res) => {
  try {
    const { role, active } = req.body;
    const update = {};
    if (role   !== undefined) update.role   = role;
    if (active !== undefined) update.active = active;

    const user = await User.findByIdAndUpdate(req.params.id, update, { new: true }).select('-password');
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });
    res.json(user);
  } catch {
    res.status(500).json({ error: 'Erro interno.' });
  }
});

// DELETE /api/admin/users/:id
app.delete('/api/admin/users/:id', adminOnly, async (req, res) => {
  if (req.params.id === req.user.id)
    return res.status(400).json({ error: 'Você não pode deletar sua própria conta.' });
  await User.findByIdAndDelete(req.params.id);
  res.json({ message: 'Usuário removido.' });
});

// GET /api/admin/stats
app.get('/api/admin/stats', adminOnly, async (req, res) => {
  const [total, admins, active] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ active: true })
  ]);
  res.json({ total, admins, active, inactive: total - active });
});

// ─── HEALTH ──────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), mongo: mongoose.connection.readyState === 1 });
});

// ─── START ───────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, async () => {
  console.log(`✔ API rodando em :${PORT}`);
  await seedAdmin();
});
