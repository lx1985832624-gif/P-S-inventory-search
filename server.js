const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// ===== 配置 =====
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const DATA_FILE = path.join(DATA_DIR, 'inventory.json');
const META_FILE = path.join(DATA_DIR, 'meta.json');

// 确保目录存在
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ===== 中间件 =====
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ===== 文件上传配置 =====
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, 'inventory_' + Date.now() + '.xlsx')
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

// ===== 解析Excel并生成JSON =====
function parseExcel(filePath) {
  const workbook = XLSX.readFile(filePath, { cellDates: false });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  // 统一字段名
  const cleanData = jsonData.map(row => ({
    物料: row['物料'] || row['Item'] || '',
    物料号: row['物料号'] || row['Description'] || '',
    计量单位: row['基本计量单位'] || row['Unit'] || '',
    产品线: row['产品线'] || row['ProductLine'] || '',
    产品线2: row['产品线2'] || row['ProductLine2'] || '',
    MPN: row['MPN'] || row['物料'] || '',
    工厂: row['工厂'] || row['Plant'] || '',
    库位: row['库位'] || row['Location'] || '',
    非限制: parseFloat(row['非限制']) || 0,
    在运库存: parseFloat(row['香港库至保税仓在运库存']) || 0,
    质量检查中: parseFloat(row['质量检查中']) || 0,
    已冻结: parseFloat(row['已冻结']) || 0,
    DATECODE: row['DATECODE'] || '',
    产地: row['产地'] || row['Origin'] || '',
    调单客户: row['调单客户'] || '',
    采购订单: row['采购订单'] || ''
  }));

  return cleanData;
}

// ===== API: 上传库存 =====
app.post('/api/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '请上传文件' });

    const data = parseExcel(req.file.path);

    // 保存为JSON供后续查询
    fs.writeFileSync(DATA_FILE, JSON.stringify(data));

    const meta = {
      total: data.length,
      updateTime: new Date().toISOString(),
      fileName: req.file.originalname
    };
    fs.writeFileSync(META_FILE, JSON.stringify(meta));

    // 清理上传的Excel文件
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      total: data.length,
      updateTime: meta.updateTime,
      message: `库存数据已更新，共 ${data.length} 条记录`
    });
  } catch (err) {
    res.status(500).json({ error: '处理失败：' + err.message });
  }
});

// ===== API: 搜索库存 =====
app.get('/api/search', (req, res) => {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return res.json({ results: [], total: 0, updateTime: null });
    }

    const query = (req.query.q || '').trim().toUpperCase();
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    const meta = fs.existsSync(META_FILE) ? JSON.parse(fs.readFileSync(META_FILE, 'utf8')) : null;

    if (!query) {
      return res.json({
        results: data.slice(0, 100),
        total: data.length,
        updateTime: meta ? meta.updateTime : null
      });
    }

    // 多字段搜索
    const results = data.filter(row =>
      String(row.MPN).toUpperCase().includes(query) ||
      String(row['物料']).toUpperCase().includes(query) ||
      String(row['物料号']).toUpperCase().includes(query) ||
      String(row['产品线']).toUpperCase().includes(query) ||
      String(row['调单客户']).toUpperCase().includes(query) ||
      String(row['采购订单']).toUpperCase().includes(query)
    );

    // 按可用库存排序
    results.sort((a, b) => b['非限制'] - a['非限制']);

    res.json({
      results: results.slice(0, 500),
      total: results.length,
      allTotal: data.length,
      updateTime: meta ? meta.updateTime : null
    });
  } catch (err) {
    res.status(500).json({ error: '搜索失败：' + err.message });
  }
});

// ===== API: 获取元数据 =====
app.get('/api/meta', (req, res) => {
  if (!fs.existsSync(META_FILE)) {
    return res.json({ total: 0, updateTime: null });
  }
  const meta = JSON.parse(fs.readFileSync(META_FILE, 'utf8'));
  res.json(meta);
});

// ===== API: 下载原始数据 =====
app.get('/api/download', (req, res) => {
  if (!fs.existsSync(DATA_FILE)) {
    return res.status(404).json({ error: '暂无库存数据' });
  }
  const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '库存');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename=inventory.xlsx');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// ===== 启动 =====
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n======================================`);
  console.log(`  力源库存查询系统已启动`);
  console.log(`  地址：http://localhost:${PORT}`);
  console.log(`======================================\n`);
});
