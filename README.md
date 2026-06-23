# 力源库存查询系统

## 部署指南

### 方案一：部署到 Render（推荐，免费）

1. 注册 https://render.com （用GitHub账号登录）
2. 点 New + → Web Service
3. 连接你的GitHub仓库，选 inventory-search
4. 填写：
   - Name: `inventory-search`
   - Environment: `Node`
   - Build Command: `npm install`
   - Start Command: `npm start`
5. 点 Create Web Service
6. 等待部署完成，获得 https://inventory-search.onrender.com

### 方案二：部署到 Railway（免费）

1. 注册 https://railway.app （用GitHub登录）
2. 点 New Project → Deploy from GitHub repo
3. 选 inventory-search 仓库
4. 自动部署完成

### 方案三：部署到阿里云/腾讯云（如果公司有云服务器）

联系公司IT部门，把 inventory_website 文件夹给他们，说：
"这是一个 Node.js 应用，在服务器上运行 npm install && npm start 就行，监听3000端口"
