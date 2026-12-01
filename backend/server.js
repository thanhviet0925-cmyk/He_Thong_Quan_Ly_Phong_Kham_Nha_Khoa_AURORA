require('dotenv').config();
const express = require('express'), cors = require('cors'), path = require('path');
const app = express();
app.use(cors());                      // cùng một máy chủ phục vụ cả web lẫn API thì có thể bỏ dòng này
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/catalog'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api', require('./routes/schedule'));
app.use('/api', require('./routes/chat'));
app.use('/api', require('./routes/snapshot'));
app.use('/api', require('./routes/account'));
app.use('/api', require('./routes/roles'));

// Phục vụ luôn giao diện: thư mục frontend đặt cạnh thư mục backend (hoặc đặt FRONTEND_DIR trong .env)
const FRONT = process.env.FRONTEND_DIR || path.join(__dirname, '..', 'frontend');
app.use(express.static(FRONT));
app.get('/', (req, res) => res.redirect('/dang-nhap.html'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Không có API này.' }));
app.use((err, req, res, next) => {                           // mọi lỗi (kể cả async) đi qua đây
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Lỗi máy chủ, vui lòng thử lại.' });
});
app.listen(process.env.PORT || 3000, () => console.log('Chạy tại http://localhost:' + (process.env.PORT || 3000)));
