import React, { useState, useEffect, useContext, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, FileText, Download, List,
  CheckCircle, Settings, BarChart2, User, Cpu,
  Search, ChevronLeft, ChevronRight, Maximize2, Minimize2, X
} from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import api from '../../services/api';

/* ─── tiny helpers ─── */
const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-3 shadow-sm p-4 mb-4 ${className}`}>{children}</div>
);

const SectionHeading = ({ icon: Icon, title, color = '#1a1a2e' }) => (
  <div className="d-flex align-items-center gap-2 mb-3 pb-2" style={{ borderBottom: `2px solid ${color}20` }}>
    <div className="rounded-2 p-1" style={{ background: `${color}15` }}>
      <Icon size={18} style={{ color }} />
    </div>
    <h6 className="mb-0 fw-bold" style={{ color }}>{title}</h6>
  </div>
);

const Field = ({ label, children, col = 'col-md-6' }) => (
  <div className={col}>
    <label className="form-label fw-semibold text-secondary" style={{ fontSize: 13 }}>
      {label}
    </label>
    {children}
  </div>
);

/* ─── main component ─── */
const CertificateGenerator = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [tab, setTab] = useState('create');
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [certificates, setCertificates] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, expired: 0, expiringSoon: 0 });

  /* list workspace controls */
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [pageSize, setPageSize] = useState(25); // 10 | 25 | 50 | 100 | 'ALL'
  const [currentPage, setCurrentPage] = useState(1);
  const [isExpandedView, setIsExpandedView] = useState(false);

  const blankForm = {
    // certificateNo is intentionally omitted — it is auto-generated
    // server-side (format: INOTEC/YYYY/MM/001, resets monthly).
    petrolPumpName: '',
    petrolPumpAddress: '',
    contactPerson: '',
    contactNo: '',
    dateOfCalibration: new Date().toISOString().split('T')[0],
    calibrationValidTill: new Date(Date.now() + 365 * 864e5).toISOString().split('T')[0],
    paymentStatus: 'PAID',
    calibratedBy: '',
    calibrationResult: 'Pass',
    machineDetails: { makeModel: '', serialNo: '', range: '150', temperature: '25' },
    conditionCheck: {
      inflatorCondition: 'OK',
      airCompressorCondition: 'OK',
      moistureFilterCondition: 'OK',
      airNozzleCondition: 'OK',
      airHoseCondition: 'OK',
      inputPowerSupply: '230V'
    },
    calibrationData: [
      { standardPressure: 20, measuredPressure: 20, error: 0 },
      { standardPressure: 30, measuredPressure: 30, error: 0 },
      { standardPressure: 40, measuredPressure: 40, error: 0 },
      { standardPressure: 50, measuredPressure: 50, error: 0 },
      { standardPressure: 60, measuredPressure: 60, error: 0 },
      { standardPressure: 70, measuredPressure: 70, error: 0 },
      { standardPressure: 80, measuredPressure: 80, error: 0 },
    ]
  };

  const [form, setForm] = useState(blankForm);

  useEffect(() => {
    if (tab === 'list') {
      fetchList();
      fetchStats();
    }
  }, [tab]);

  // Close expanded directory on Escape key
  useEffect(() => {
    if (!isExpandedView) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsExpandedView(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpandedView]);

  const fetchList = async () => {
    setListLoading(true);
    try {
      // Request a high limit first so paginated backends return all certificates
      const firstRes = await api.get('/certificates', { params: { page: 1, limit: 1000 } });
      const body = firstRes.data || {};
      let allCerts = Array.isArray(body.data) ? body.data : [];

      const totalPages =
        body.pagination?.pages ??
        body.pagination?.totalPages ??
        body.totalPages ??
        body.pages ??
        1;

      const totalCount =
        body.pagination?.total ??
        body.total ??
        body.count ??
        null;

      // Fallback: if backend caps `limit` per page, fetch remaining pages automatically
      if (totalPages > 1 && allCerts.length > 0) {
        const seenIds = new Set(allCerts.map(c => c._id));
        const pageLimit = allCerts.length;
        for (let p = 2; p <= totalPages; p++) {
          const pageRes = await api.get('/certificates', { params: { page: p, limit: pageLimit } });
          const pageData = Array.isArray(pageRes.data?.data) ? pageRes.data.data : [];
          const fresh = pageData.filter(c => !seenIds.has(c._id));
          if (fresh.length === 0) break;
          fresh.forEach(c => seenIds.add(c._id));
          allCerts = [...allCerts, ...fresh];
        }
      } else if (totalCount && allCerts.length < totalCount && allCerts.length > 0) {
        const seenIds = new Set(allCerts.map(c => c._id));
        const pageLimit = allCerts.length;
        let p = 2;
        while (allCerts.length < totalCount) {
          const pageRes = await api.get('/certificates', { params: { page: p, limit: pageLimit } });
          const pageData = Array.isArray(pageRes.data?.data) ? pageRes.data.data : [];
          const fresh = pageData.filter(c => !seenIds.has(c._id));
          if (fresh.length === 0) break;
          fresh.forEach(c => seenIds.add(c._id));
          allCerts = [...allCerts, ...fresh];
          p++;
        }
      }

      setCertificates(allCerts);
    } catch (e) {
      console.error(e);
    } finally {
      setListLoading(false);
    }
  };

  const fetchStats = async () => {
    try { const r = await api.get('/certificates/stats'); setStats(r.data.data); }
    catch (e) { console.error(e); }
  };

  const refreshListAndStats = () => {
    fetchList();
    fetchStats();
  };

  /* filtering + pagination */
  const filteredCertificates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certificates.filter(c => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (paymentFilter !== 'ALL' && c.paymentStatus !== paymentFilter) return false;
      if (!q) return true;
      return (
        c.certificateNo?.toLowerCase().includes(q) ||
        c.petrolPumpName?.toLowerCase().includes(q) ||
        c.petrolPumpAddress?.toLowerCase().includes(q) ||
        c.contactPerson?.toLowerCase().includes(q) ||
        c.contactNo?.toLowerCase().includes(q)
      );
    });
  }, [certificates, searchQuery, statusFilter, paymentFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, paymentFilter, pageSize]);

  const effectivePageSize = pageSize === 'ALL'
    ? Math.max(filteredCertificates.length, 1)
    : pageSize;
  const totalPages = Math.max(1, Math.ceil(filteredCertificates.length / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);

  const visibleCertificates = useMemo(() => {
    if (pageSize === 'ALL') return filteredCertificates;
    const start = (safePage - 1) * effectivePageSize;
    return filteredCertificates.slice(start, start + effectivePageSize);
  }, [filteredCertificates, pageSize, safePage, effectivePageSize]);

  const startRow = filteredCertificates.length === 0 ? 0 : (safePage - 1) * effectivePageSize + 1;
  const endRow = Math.min(safePage * effectivePageSize, filteredCertificates.length);

  const isBackendCapped =
    !listLoading &&
    stats.total > 0 &&
    certificates.length > 0 &&
    certificates.length < stats.total;

  /* field handlers */
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const setMachine = (k, v) => setForm(p => ({ ...p, machineDetails: { ...p.machineDetails, [k]: v } }));
  const setCond = (k, v) => setForm(p => ({ ...p, conditionCheck: { ...p.conditionCheck, [k]: v } }));

  const setCalib = (i, field, val) => {
    const updated = form.calibrationData.map((r, idx) => {
      if (idx !== i) return r;
      const row = { ...r, [field]: parseFloat(val) || 0 };
      row.error = parseFloat((row.measuredPressure - row.standardPressure).toFixed(2));
      return row;
    });
    setForm(p => ({ ...p, calibrationData: updated }));
  };

  /* submit */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setLoading(true);
    try {
      const payload = {
        ...form,
        machineDetails: {
          ...form.machineDetails,
          range: parseFloat(form.machineDetails.range) || 100,
          temperature: parseFloat(form.machineDetails.temperature) || 25,
        }
      };

      const createRes = await api.post('/certificates', payload);
      if (!createRes.data.success) throw new Error(createRes.data.message);

      const certId = createRes.data.data._id;
      const certNo = createRes.data.data.certificateNo; // returned by the backend after auto-generation

      const pdfRes = await api.get(`/certificates/${certId}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([pdfRes.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${certNo.replace(/\//g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click(); a.remove();
      window.URL.revokeObjectURL(url);

      setSuccess(`✅ Certificate ${certNo} generated & downloaded!`);
      setForm(blankForm);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to generate certificate.');
    } finally {
      setLoading(false);
    }
  };

  const downloadCert = async (cert) => {
    try {
      const r = await api.get(`/certificates/${cert._id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([r.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = `${cert.certificateNo.replace(/\//g, '_')}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
    } catch { alert('Download failed'); }
  };

  /* styles */
  const NAVY = '#1a1a2e';
  const BLUE = '#2563eb';

  const tabBtn = (id, label, Icon) => (
    <button
      key={id}
      onClick={() => setTab(id)}
      className={`btn d-flex align-items-center gap-2 px-4 py-2 ${tab === id ? 'text-white' : 'text-secondary bg-white border'}`}
      style={{
        borderRadius: 10,
        fontWeight: 600,
        fontSize: 14,
        background: tab === id ? NAVY : undefined,
        border: tab === id ? 'none' : undefined,
        boxShadow: tab === id ? '0 2px 8px rgba(26,26,46,.3)' : undefined
      }}
    >
      <Icon size={16} />{label}
    </button>
  );

  const conditionOpts = ['OK', 'NOT OK', 'NA', 'Good', 'Fair', 'Poor'];

  /* reusable certificates directory card (used inline and in full-screen directory space) */
  const renderDirectoryCard = (expanded = false) => (
    <div
      className="card border-0 shadow-sm rounded-3 overflow-hidden d-flex flex-column"
      style={expanded ? { height: '100%' } : undefined}
    >
      {/* Header */}
      <div
        className="d-flex flex-wrap align-items-center justify-content-between gap-2 p-3"
        style={{ background: NAVY }}
      >
        <div className="d-flex align-items-center gap-2">
          <span className="text-white fw-bold">All Certificates</span>
          <span
            className="badge"
            style={{ background: 'rgba(255,255,255,0.16)', color: 'white', fontWeight: 600 }}
          >
            {filteredCertificates.length}
            {filteredCertificates.length !== certificates.length ? ` of ${certificates.length}` : ''}
          </span>
        </div>

        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-light d-flex align-items-center gap-1"
            onClick={() => setIsExpandedView(!expanded)}
            title={expanded ? 'Exit full space' : 'Open dedicated full-screen directory'}
          >
            {expanded ? <><Minimize2 size={14} /> Exit Full View</> : <><Maximize2 size={14} /> Separate Full View</>}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-light"
            onClick={refreshListAndStats}
            disabled={listLoading}
          >
            {listLoading ? '⏳ Loading...' : '🔄 Refresh'}
          </button>
        </div>
      </div>

      {/* Warning if server ignores limit and still caps rows */}
      {isBackendCapped && (
        <div className="alert alert-warning rounded-0 mb-0 py-2 px-3 border-0 border-bottom" style={{ fontSize: 13 }}>
          ⚠️ Loaded <strong>{certificates.length}</strong> of <strong>{stats.total}</strong> certificates.
          Your backend <code>GET /certificates</code> endpoint is capping the response size—check its query <code>limit</code> handling.
        </div>
      )}

      {/* Search & Filters Toolbar */}
      <div className="bg-light border-bottom p-3">
        <div className="row g-2 align-items-center">
          <div className="col-md-5">
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-white border-end-0 text-muted">
                <Search size={14} />
              </span>
              <input
                type="text"
                className="form-control border-start-0"
                placeholder="Search cert no., petrol pump, contact, phone..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="btn btn-outline-secondary bg-white border-start-0"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="col-md-2 col-4">
            <select
              className="form-select form-select-sm"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Status</option>
              <option value="Active">Active</option>
              <option value="Expired">Expired</option>
            </select>
          </div>

          <div className="col-md-2 col-4">
            <select
              className="form-select form-select-sm"
              value={paymentFilter}
              onChange={e => setPaymentFilter(e.target.value)}
            >
              <option value="ALL">All Payments</option>
              <option value="PAID">PAID</option>
              <option value="AMC">AMC</option>
            </select>
          </div>

          <div className="col-md-3 col-4">
            <select
              className="form-select form-select-sm"
              value={pageSize}
              onChange={e => setPageSize(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
            >
              <option value={10}>10 per page</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
              <option value="ALL">Show All ({filteredCertificates.length})</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div
        className="table-responsive"
        style={{
          maxHeight: expanded ? 'calc(100vh - 230px)' : 540,
          overflowY: 'auto',
          flex: expanded ? 1 : undefined
        }}
      >
        <table className="table table-hover mb-0" style={{ fontSize: 14 }}>
          <thead className="bg-light" style={{ position: 'sticky', top: 0, zIndex: 2 }}>
            <tr>
              <th style={{ background: '#f8fafc' }}>Certificate No.</th>
              <th style={{ background: '#f8fafc' }}>Petrol Pump</th>
              <th style={{ background: '#f8fafc' }}>Contact</th>
              <th style={{ background: '#f8fafc' }}>Cal. Date</th>
              <th style={{ background: '#f8fafc' }}>Valid Till</th>
              <th style={{ background: '#f8fafc' }}>Payment</th>
              <th style={{ background: '#f8fafc' }}>Status</th>
              <th style={{ background: '#f8fafc' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {listLoading && certificates.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-5 text-muted">
                  <span className="spinner-border spinner-border-sm me-2"></span>
                  Loading certificates...
                </td>
              </tr>
            ) : visibleCertificates.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-5 text-muted">
                  {certificates.length === 0
                    ? 'No certificates yet. Generate your first one!'
                    : 'No certificates match your current search or filters.'}
                </td>
              </tr>
            ) : visibleCertificates.map(c => (
              <tr key={c._id}>
                <td className="fw-bold" style={{ color: NAVY, whiteSpace: 'nowrap' }}>{c.certificateNo}</td>
                <td>
                  <div className="fw-semibold">{c.petrolPumpName}</div>
                  <small className="text-muted">
                    {expanded
                      ? c.petrolPumpAddress
                      : `${c.petrolPumpAddress?.substring(0, 28) || ''}${c.petrolPumpAddress?.length > 28 ? '…' : ''}`}
                  </small>
                </td>
                <td>
                  <div>{c.contactPerson}</div>
                  <small className="text-muted">{c.contactNo}</small>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>{new Date(c.dateOfCalibration).toLocaleDateString('en-GB')}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{new Date(c.calibrationValidTill).toLocaleDateString('en-GB')}</td>
                <td>
                  <span className={`badge bg-${c.paymentStatus === 'AMC' ? 'primary' : 'success'}`}>
                    {c.paymentStatus}
                  </span>
                </td>
                <td>
                  <span className={`badge bg-${c.status === 'Active' ? 'success' : c.status === 'Expired' ? 'danger' : 'secondary'}`}>
                    {c.status}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary d-flex align-items-center gap-1"
                    onClick={() => downloadCert(c)}
                  >
                    <Download size={13} /> PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="bg-light border-top px-3 py-2 d-flex flex-wrap align-items-center justify-content-between gap-2" style={{ fontSize: 13 }}>
        <span className="text-muted">
          Showing <strong>{startRow}</strong>–<strong>{endRow}</strong> of <strong>{filteredCertificates.length}</strong> certificates
        </span>

        {pageSize !== 'ALL' && totalPages > 1 && (
          <div className="d-flex align-items-center gap-1">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-flex align-items-center"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} /> Prev
            </button>

            <span className="px-2 fw-semibold" style={{ color: NAVY }}>
              Page {safePage} / {totalPages}
            </span>

            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-flex align-items-center"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: '#f0f4f8', fontFamily: "'Inter', sans-serif" }}>

      {/* ── Navbar ── */}
      <nav style={{
        background: NAVY,
        padding: '0 24px',
        height: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        boxShadow: '0 2px 12px rgba(0,0,0,.3)'
      }}>
        <button
          onClick={() => navigate('/admin/dashboard')}
          className="btn btn-outline-light btn-sm d-flex align-items-center gap-2"
          style={{ borderRadius: 8 }}
        >
          <ArrowLeft size={16} /> Back
        </button>

        <div className="d-flex align-items-center gap-2">
          <div style={{ background: BLUE, borderRadius: 8, padding: '6px 8px', display: 'flex' }}>
            <FileText size={18} color="white" />
          </div>
          <div>
            <div style={{ color: 'white', fontWeight: 700, fontSize: 16, lineHeight: 1.1 }}>
              Certificate Generator
            </div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>
              INOTEC Calibration Management
            </div>
          </div>
        </div>

        <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>
          {user?.name}
        </div>
      </nav>

      {/* ── Hero Strip ── */}
      <div style={{ background: `linear-gradient(135deg, ${NAVY} 0%, #16213e 100%)`, padding: '28px 0 20px' }}>
        <div className="container text-center">
          <h2 style={{ color: 'white', fontWeight: 800, fontSize: 26, marginBottom: 6 }}>
            Calibration Certificate Generator
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14, marginBottom: 20 }}>
            Generate ISO-compliant calibration certificates for tyre inflators
          </p>

          {/* Tab Switcher */}
          <div className="d-flex justify-content-center gap-3">
            {tabBtn('create', 'Generate New', FileText)}
            {tabBtn('list', 'All Certificates', List)}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="container py-4" style={{ maxWidth: tab === 'list' ? 1100 : 860 }}>

        {/* Alerts */}
        {error && (
          <div className="alert alert-danger alert-dismissible d-flex align-items-center gap-2">
            <span>⚠️</span> {error}
            <button className="btn-close ms-auto" onClick={() => setError('')}></button>
          </div>
        )}
        {success && (
          <div className="alert alert-success alert-dismissible d-flex align-items-center gap-2">
            <span>✅</span> {success}
            <button className="btn-close ms-auto" onClick={() => setSuccess('')}></button>
          </div>
        )}

        {/* ══════ CREATE TAB ══════ */}
        {tab === 'create' && (
          <form onSubmit={handleSubmit}>

            {/* ── Certificate Info ── */}
            <Card>
              <SectionHeading icon={FileText} title="Certificate Information" color={BLUE} />
              <div className="row g-3">
                <Field label="Certificate No.">
                  <input
                    className="form-control"
                    value="Auto-generated on save"
                    disabled
                    readOnly
                    style={{ background: '#f1f5f9', color: '#6b7280', fontStyle: 'italic' }}
                  />
                </Field>
                <Field label="Payment Status *">
                  <select className="form-select" value={form.paymentStatus}
                    onChange={e => set('paymentStatus', e.target.value)}>
                    <option value="PAID">PAID</option>
                    <option value="AMC">AMC</option>
                  </select>
                </Field>
                <Field label="Date of Calibration *" col="col-md-4">
                  <input className="form-control" type="date" value={form.dateOfCalibration}
                    onChange={e => set('dateOfCalibration', e.target.value)} required />
                </Field>
                <Field label="Valid Till *" col="col-md-4">
                  <input className="form-control" type="date" value={form.calibrationValidTill}
                    onChange={e => set('calibrationValidTill', e.target.value)} required />
                </Field>
                <Field label="Calibration Result" col="col-md-4">
                  <select className="form-select" value={form.calibrationResult}
                    onChange={e => set('calibrationResult', e.target.value)}>
                    <option value="Pass">Pass</option>
                    <option value="Fail">Fail</option>
                  </select>
                </Field>
                <Field label="Calibrated By *">
                  <input className="form-control" value={form.calibratedBy}
                    onChange={e => set('calibratedBy', e.target.value)}
                    placeholder="Technician name" required />
                </Field>
              </div>
            </Card>

            {/* ── Customer Info ── */}
            <Card>
              <SectionHeading icon={User} title="Customer / Petrol Pump Details" color="#7c3aed" />
              <div className="row g-3">
                <Field label="Petrol Pump Name *">
                  <input className="form-control" value={form.petrolPumpName}
                    onChange={e => set('petrolPumpName', e.target.value)}
                    placeholder="Sharma Petrol Pump" required />
                </Field>
                <Field label="Contact Person *">
                  <input className="form-control" value={form.contactPerson}
                    onChange={e => set('contactPerson', e.target.value)}
                    placeholder="Contact person name" required />
                </Field>
                <Field label="Full Address *" col="col-12">
                  <textarea className="form-control" rows={2} value={form.petrolPumpAddress}
                    onChange={e => set('petrolPumpAddress', e.target.value)}
                    placeholder="Full address of the petrol pump" required />
                </Field>
                <Field label="Contact No. *">
                  <input className="form-control" value={form.contactNo}
                    onChange={e => set('contactNo', e.target.value)}
                    placeholder="+91XXXXXXXXXX" required />
                </Field>
              </div>
            </Card>

            {/* ── Machine Details ── */}
            <Card>
              <SectionHeading icon={Cpu} title="Machine / Equipment Details" color="#059669" />
              <div className="row g-3">
                <Field label="Make / Model *">
                  <input className="form-control" value={form.machineDetails.makeModel}
                    onChange={e => setMachine('makeModel', e.target.value)}
                    placeholder="INOTEC / NT-5000" required />
                </Field>
                <Field label="Serial No. *">
                  <input className="form-control" value={form.machineDetails.serialNo}
                    onChange={e => setMachine('serialNo', e.target.value)}
                    placeholder="NT5000-2024-001" required />
                </Field>
                <Field label="Range (PSI)" col="col-md-4">
                  <input className="form-control" type="number" value={form.machineDetails.range}
                    onChange={e => setMachine('range', e.target.value)} placeholder="100" />
                </Field>
                <Field label="Temperature (°C)" col="col-md-4">
                  <input className="form-control" type="number" value={form.machineDetails.temperature}
                    onChange={e => setMachine('temperature', e.target.value)} placeholder="25" />
                </Field>
              </div>
            </Card>

            {/* ── Condition Check ── */}
            <Card>
              <SectionHeading icon={CheckCircle} title="Condition Check" color="#d97706" />
              <div className="row g-3">
                {[
                  ['inflatorCondition', 'Inflator Condition'],
                  ['airCompressorCondition', 'Air Compressor'],
                  ['moistureFilterCondition', 'Moisture Filter'],
                  ['airNozzleCondition', 'Air Nozzle'],
                  ['airHoseCondition', 'Air Hose'],
                ].map(([key, label]) => (
                  <Field key={key} label={label} col="col-md-4">
                    <select className="form-select" value={form.conditionCheck[key]}
                      onChange={e => setCond(key, e.target.value)}>
                      {conditionOpts.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </Field>
                ))}
                <Field label="Input Power Supply" col="col-md-4">
                  <input className="form-control" value={form.conditionCheck.inputPowerSupply}
                    onChange={e => setCond('inputPowerSupply', e.target.value)}
                    placeholder="230V" />
                </Field>
              </div>
            </Card>

            {/* ── Calibration Data ── */}
            <Card>
              <SectionHeading icon={BarChart2} title="Calibration Chart — 7 Readings Required" color={NAVY} />
              <div className="table-responsive">
                <table className="table table-bordered align-middle mb-2" style={{ fontSize: 14 }}>
                  <thead>
                    <tr style={{ background: NAVY, color: 'white' }}>
                      <th className="text-center" style={{ width: 60 }}>S.No.</th>
                      <th>Standard Pressure (PSI)</th>
                      <th>Measured Pressure (PSI)</th>
                      <th style={{ width: 120 }}>Error (Auto)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.calibrationData.map((row, i) => (
                      <tr key={i}>
                        <td className="text-center fw-bold text-muted">{i + 1}</td>
                        <td>
                          <input className="form-control form-control-sm" type="number" step="0.1"
                            value={row.standardPressure}
                            onChange={e => setCalib(i, 'standardPressure', e.target.value)} />
                        </td>
                        <td>
                          <input className="form-control form-control-sm" type="number" step="0.1"
                            value={row.measuredPressure}
                            onChange={e => setCalib(i, 'measuredPressure', e.target.value)} />
                        </td>
                        <td>
                          <input className="form-control form-control-sm text-center fw-bold"
                            value={row.error} readOnly
                            style={{
                              background: row.error === 0 ? '#d1fae5' :
                                Math.abs(row.error) <= 2 ? '#fef3c7' : '#fee2e2',
                              color: row.error === 0 ? '#065f46' :
                                Math.abs(row.error) <= 2 ? '#92400e' : '#991b1b',
                              border: 'none'
                            }} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <small className="text-muted d-block mt-1">
                🟢 Error = 0 &nbsp;|&nbsp; 🟡 Error ≤ ±2 PSI &nbsp;|&nbsp; 🔴 Error &gt; ±2 PSI
              </small>
            </Card>

            {/* ── Submit ── */}
            <div className="text-center pb-5">
              <button
                type="submit"
                disabled={loading}
                style={{
                  background: loading ? '#94a3b8' : NAVY,
                  color: 'white',
                  border: 'none',
                  borderRadius: 12,
                  padding: '14px 48px',
                  fontWeight: 700,
                  fontSize: 16,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 15px rgba(26,26,46,.3)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10
                }}
              >
                {loading
                  ? <><span className="spinner-border spinner-border-sm"></span> Generating PDF...</>
                  : <><Download size={20} /> Generate & Download PDF</>
                }
              </button>
            </div>

          </form>
        )}

        {/* ══════ LIST TAB ══════ */}
        {tab === 'list' && (
          <div>
            {/* Stats */}
            <div className="row g-3 mb-4">
              {[
                { label: 'Total', value: stats.total, bg: NAVY, icon: '📋' },
                { label: 'Active', value: stats.active, bg: '#16a34a', icon: '✅' },
                { label: 'Expired', value: stats.expired, bg: '#dc2626', icon: '❌' },
                { label: 'Expiring in 30d', value: stats.expiringSoon, bg: '#d97706', icon: '⚠️' },
              ].map((s, i) => (
                <div className="col-md-3 col-6" key={i}>
                  <div className="text-white text-center rounded-3 py-3 shadow-sm"
                    style={{ background: s.bg }}>
                    <div style={{ fontSize: 22 }}>{s.icon}</div>
                    <h3 className="my-1 fw-bold">{s.value}</h3>
                    <small style={{ opacity: 0.8 }}>{s.label}</small>
                  </div>
                </div>
              ))}
            </div>

            {renderDirectoryCard(false)}
          </div>
        )}
      </div>

      {/* ══════ SEPARATE FULL-SCREEN CERTIFICATES SPACE ══════ */}
      {tab === 'list' && isExpandedView && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1050,
            background: '#f0f4f8',
            padding: 16,
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {renderDirectoryCard(true)}
        </div>
      )}
    </div>
  );
};

export default CertificateGenerator;