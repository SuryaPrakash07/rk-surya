/**
 * RK Vasool backend — public, no login required.
 * Express + SQLite (better-sqlite3)
 *
 * Env vars (optional):
 *  PORT      - defaults to 3000
 *  DB_PATH   - defaults to ./data/rk-vasool.db
 */
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'rk-vasool.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

/* ---------------- Schema ---------------- */
db.exec(`
CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  role TEXT DEFAULT 'Agent',
  route TEXT
);
CREATE TABLE IF NOT EXISTS borrowers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  route TEXT,
  address TEXT
);
CREATE TABLE IF NOT EXISTS loans (
  id TEXT PRIMARY KEY,
  borrower_id TEXT NOT NULL,
  type TEXT NOT NULL,
  term INTEGER NOT NULL,
  principal REAL NOT NULL,
  interest_rate REAL NOT NULL,
  start_date TEXT NOT NULL,
  status TEXT DEFAULT 'active'
);
CREATE TABLE IF NOT EXISTS collections (
  id TEXT PRIMARY KEY,
  loan_id TEXT NOT NULL,
  amount REAL NOT NULL,
  date TEXT NOT NULL,
  staff_id TEXT,
  note TEXT
);
CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  staff_id TEXT,
  category TEXT,
  amount REAL NOT NULL,
  date TEXT NOT NULL,
  note TEXT,
  status TEXT DEFAULT 'pending'
);
`);

/* ---------------- App ---------------- */
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const uid = (p) => p + '_' + Math.random().toString(36).slice(2,10);

function mapLoan(l){ return { id:l.id, borrowerId:l.borrower_id, type:l.type, term:l.term, principal:l.principal, interestRate:l.interest_rate, startDate:l.start_date, status:l.status }; }
function mapCollection(c){ return { id:c.id, loanId:c.loan_id, amount:c.amount, date:c.date, staffId:c.staff_id, note:c.note }; }
function mapExpense(e){ return { id:e.id, staffId:e.staff_id, category:e.category, amount:e.amount, date:e.date, note:e.note, status:e.status }; }

/* ---- Bulk fetch (initial app load) ---- */
app.get('/api/all', (req, res) => {
  res.json({
    borrowers: db.prepare('SELECT * FROM borrowers').all(),
    loans: db.prepare('SELECT * FROM loans').all().map(mapLoan),
    collections: db.prepare('SELECT * FROM collections').all().map(mapCollection),
    staff: db.prepare('SELECT id,name,phone,role,route FROM staff').all(),
    expenses: db.prepare('SELECT * FROM expenses').all().map(mapExpense),
  });
});

/* ---- Borrowers ---- */
app.post('/api/borrowers', (req, res) => {
  const { name, phone, route, address } = req.body;
  if(!name) return res.status(400).json({ error: 'Name required' });
  const id = uid('bor');
  db.prepare('INSERT INTO borrowers (id,name,phone,route,address) VALUES (?,?,?,?,?)').run(id, name, phone||'', route||'', address||'');
  res.json({ id, name, phone, route, address });
});
app.put('/api/borrowers/:id', (req, res) => {
  const { name, phone, route, address } = req.body;
  db.prepare('UPDATE borrowers SET name=?,phone=?,route=?,address=? WHERE id=?').run(name, phone||'', route||'', address||'', req.params.id);
  res.json({ ok: true });
});
app.delete('/api/borrowers/:id', (req, res) => {
  db.prepare('DELETE FROM borrowers WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

/* ---- Loans ---- */
app.post('/api/loans', (req, res) => {
  const { borrowerId, type, term, principal, interestRate, startDate } = req.body;
  const id = uid('loan');
  db.prepare('INSERT INTO loans (id,borrower_id,type,term,principal,interest_rate,start_date,status) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, borrowerId, type, term, principal, interestRate, startDate, 'active');
  res.json(mapLoan({ id, borrower_id: borrowerId, type, term, principal, interest_rate: interestRate, start_date: startDate, status: 'active' }));
});
app.put('/api/loans/:id/status', (req, res) => {
  db.prepare('UPDATE loans SET status=? WHERE id=?').run(req.body.status, req.params.id);
  res.json({ ok: true });
});
app.delete('/api/loans/:id', (req, res) => {
  db.prepare('DELETE FROM collections WHERE loan_id=?').run(req.params.id);
  db.prepare('DELETE FROM loans WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

/* ---- Collections ---- */
app.post('/api/collections', (req, res) => {
  const { loanId, amount, date, note, staffId } = req.body;
  if(!loanId || !amount) return res.status(400).json({ error: 'loanId and amount required' });
  const id = uid('col');
  db.prepare('INSERT INTO collections (id,loan_id,amount,date,staff_id,note) VALUES (?,?,?,?,?,?)')
    .run(id, loanId, amount, date, staffId || null, note || '');
  res.json(mapCollection({ id, loan_id: loanId, amount, date, staff_id: staffId || null, note }));
});
app.delete('/api/collections/:id', (req, res) => {
  db.prepare('DELETE FROM collections WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

/* ---- Staff ---- */
app.post('/api/staff', (req, res) => {
  const { name, phone, role, route } = req.body;
  if(!name) return res.status(400).json({ error: 'Name required' });
  const id = uid('stf');
  db.prepare('INSERT INTO staff (id,name,phone,role,route) VALUES (?,?,?,?,?)')
    .run(id, name, phone || null, role || 'Agent', route || '');
  res.json({ id, name, phone, role, route });
});
app.put('/api/staff/:id', (req, res) => {
  const { name, phone, role, route } = req.body;
  db.prepare('UPDATE staff SET name=?,phone=?,role=?,route=? WHERE id=?')
    .run(name, phone || null, role, route || '', req.params.id);
  res.json({ ok: true });
});
app.delete('/api/staff/:id', (req, res) => {
  db.prepare('DELETE FROM staff WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

/* ---- Expenses ---- */
app.post('/api/expenses', (req, res) => {
  const { category, amount, date, note, staffId } = req.body;
  const id = uid('exp');
  db.prepare('INSERT INTO expenses (id,staff_id,category,amount,date,note,status) VALUES (?,?,?,?,?,?,?)')
    .run(id, staffId || null, category, amount, date, note || '', 'pending');
  res.json(mapExpense({ id, staff_id: staffId || null, category, amount, date, note, status: 'pending' }));
});
app.put('/api/expenses/:id/status', (req, res) => {
  db.prepare('UPDATE expenses SET status=? WHERE id=?').run(req.body.status, req.params.id);
  res.json({ ok: true });
});
app.delete('/api/expenses/:id', (req, res) => {
  db.prepare('DELETE FROM expenses WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

/* ---- Excel backup export ---- */
app.get('/api/export/excel', async (req, res) => {
  try{
    const borrowers = db.prepare('SELECT * FROM borrowers').all();
    const loans = db.prepare('SELECT * FROM loans').all();
    const collections = db.prepare('SELECT * FROM collections').all();
    const staff = db.prepare('SELECT id,name,phone,role,route FROM staff').all();
    const expenses = db.prepare('SELECT * FROM expenses').all();

    const borrowerName = (id) => { const b = borrowers.find(x => x.id === id); return b ? b.name : id; };
    const staffName = (id) => { const s = staff.find(x => x.id === id); return s ? s.name : (id || ''); };

    const wb = new ExcelJS.Workbook();
    wb.creator = 'RK Vasool';
    wb.created = new Date();

    const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5B3E9E' } };
    const HEADER_FONT = { bold: true, color: { argb: 'FFFFFFFF' } };
    const CUR_FMT = '"₹"#,##0;("₹"#,##0);"-"';

    function addSheet(name, columns, rows){
      const sheet = wb.addWorksheet(name);
      sheet.columns = columns;
      rows.forEach(r => sheet.addRow(r));
      sheet.getRow(1).eachCell(cell => { cell.fill = HEADER_FILL; cell.font = HEADER_FONT; });
      sheet.views = [{ state: 'frozen', ySplit: 1 }];
      return sheet;
    }

    addSheet('Summary', [
      { header: 'Metric', key: 'k', width: 32 },
      { header: 'Value', key: 'v', width: 20 },
    ], (() => {
      const totalPrincipal = loans.reduce((s,l)=>s+l.principal,0);
      const totalCollected = collections.reduce((s,c)=>s+c.amount,0);
      let principalCollected = 0;
      loans.forEach(l=>{
        const total = l.principal*(1+l.interest_rate/100);
        const collected = collections.filter(c=>c.loan_id===l.id).reduce((s,c)=>s+c.amount,0);
        principalCollected += total>0 ? collected*(l.principal/total) : 0;
      });
      const interestCollected = totalCollected - principalCollected;
      const approvedExpenses = expenses.filter(e=>e.status==='approved').reduce((s,e)=>s+e.amount,0);
      return [
        { k: 'Export Date', v: new Date().toISOString().slice(0,10) },
        { k: 'Total Borrowers', v: borrowers.length },
        { k: 'Total Loans', v: loans.length },
        { k: 'Active Loans', v: loans.filter(l=>l.status==='active').length },
        { k: 'Total Principal Given', v: totalPrincipal },
        { k: 'Total Principal Collected', v: Math.round(principalCollected) },
        { k: 'Interest Profit Collected', v: Math.round(interestCollected) },
        { k: 'Total Collected (all time)', v: totalCollected },
        { k: 'Approved Expenses', v: approvedExpenses },
        { k: 'Net (Collected − Expenses)', v: totalCollected - approvedExpenses },
      ];
    })());
    wb.getWorksheet('Summary').getColumn(2).numFmt = CUR_FMT;
    wb.getWorksheet('Summary').getCell('B3').numFmt = '0';
    wb.getWorksheet('Summary').getCell('B4').numFmt = '0';
    wb.getWorksheet('Summary').getCell('B2').numFmt = '0';

    addSheet('Borrowers', [
      { header: 'ID', key: 'id', width: 14 },
      { header: 'Name', key: 'name', width: 22 },
      { header: 'Phone', key: 'phone', width: 14 },
      { header: 'Route', key: 'route', width: 16 },
      { header: 'Address', key: 'address', width: 30 },
    ], borrowers);

    const loanSheet = addSheet('Loans', [
      { header: 'Loan ID', key: 'id', width: 14 },
      { header: 'Borrower', key: 'borrower', width: 20 },
      { header: 'Type', key: 'type', width: 10 },
      { header: 'Principal', key: 'principal', width: 12 },
      { header: 'Interest %', key: 'interest_rate', width: 10 },
      { header: 'Term', key: 'term', width: 8 },
      { header: 'Given On', key: 'start_date', width: 14 },
      { header: 'Status', key: 'status', width: 10 },
    ], loans.map(l => ({ ...l, borrower: borrowerName(l.borrower_id) })));
    loanSheet.getColumn('principal').numFmt = CUR_FMT;

    const colSheet = addSheet('Collections', [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Loan ID', key: 'loan_id', width: 12 },
      { header: 'Borrower', key: 'borrower', width: 20 },
      { header: 'Amount', key: 'amount', width: 12 },
      { header: 'Collected By', key: 'staff', width: 16 },
      { header: 'Note', key: 'note', width: 26 },
    ], collections.map(c => {
      const loan = loans.find(l => l.id === c.loan_id);
      return { ...c, borrower: loan ? borrowerName(loan.borrower_id) : '', staff: staffName(c.staff_id) };
    }));
    colSheet.getColumn('amount').numFmt = CUR_FMT;

    addSheet('Staff', [
      { header: 'ID', key: 'id', width: 14 },
      { header: 'Name', key: 'name', width: 20 },
      { header: 'Phone', key: 'phone', width: 14 },
      { header: 'Role', key: 'role', width: 12 },
      { header: 'Route', key: 'route', width: 16 },
    ], staff);

    const expSheet = addSheet('Expenses', [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Staff', key: 'staff', width: 18 },
      { header: 'Category', key: 'category', width: 14 },
      { header: 'Amount', key: 'amount', width: 12 },
      { header: 'Note', key: 'note', width: 24 },
      { header: 'Status', key: 'status', width: 12 },
    ], expenses.map(e => ({ ...e, staff: staffName(e.staff_id) })));
    expSheet.getColumn('amount').numFmt = CUR_FMT;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="rk-vasool-backup-${new Date().toISOString().slice(0,10)}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  }catch(e){
    console.error(e);
    res.status(500).json({ error: 'Export failed' });
  }
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Fallback to index.html for the SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => console.log(`RK Vasool server running on port ${PORT} (public, no login)`));
