import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  QrCode, Search, ArrowLeft, Download, Eye, Filter, X, FileSpreadsheet, ExternalLink
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Layout } from '@/components/layout/Layout';
import { useToolStore } from '@/stores/toolStore';
import { useDrawingStore } from '@/stores/drawingStore';
import { usePreSettingStore } from '@/stores/preSettingStore';
import { useAuthStore } from '@/stores/authStore';
import type { ToolListMaster } from '@/types';
import { cn } from '@/lib/utils';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// Presetting-eligible prefixes
const PRESETTING_PREFIXES = ['SAD', 'SAR', 'SAT', 'SAB', 'SAC', 'SABC', 'SACH', 'SBHA', 'SABH', 'SOAC', 'SWB', 'SQW', 'SELT', 'SAN'];

// All columns including new ones
const COLUMNS = [
  { key: 'qrComponent', label: 'QR No Component', w: 170 },
  { key: 'qrAssembly', label: 'QR No Assembly', w: 160 },
  { key: 'toolCode', label: 'Tool Code', w: 130 },
  { key: 'toolType', label: 'Tool Type', w: 110 },
  { key: 'lineNo', label: 'Line No.', w: 90 },
  { key: 'machineNo', label: 'Machine', w: 100 },
  { key: 'set', label: 'Set', w: 55 },
  { key: 'model', label: 'Model', w: 110 },
  { key: 'processNo', label: 'Process', w: 90 },
  { key: 'toolLife', label: 'Tool Life', w: 85 },
  { key: 'qtyToolNew', label: 'Qty New', w: 70 },
  { key: 'makerToolNew', label: 'Maker', w: 100 },
  { key: 'supplierToolNew', label: 'Supplier', w: 100 },
  { key: 'kanbanOn', label: 'Kanban On', w: 80 },
  { key: 'toolDrawing', label: 'Tool Drawing', w: 110 },
  { key: 'preSettingDrawing', label: 'Presetting Drawing', w: 140 },
  { key: 'status', label: 'Status', w: 80 },
  { key: 'createdAt', label: 'วันที่สร้าง', w: 110 },
] as const;

type ColKey = typeof COLUMNS[number]['key'];
const PAGE_SIZES = [25, 50, 100, 250];

export function KanbanViewer() {
  const navigate = useNavigate();
  const { toolLists } = useToolStore();
  const { drawings } = useDrawingStore();
  const { preSettings } = usePreSettingStore();
  const { user } = useAuthStore();

  const [filters, setFilters] = useState<Partial<Record<ColKey, string>>>({});
  const [showFilters, setShowFilters] = useState(true);
  const [pageSize, setPageSize] = useState(50);
  const [currentPage, setCurrentPage] = useState(1);

  // Get field value for display
  function getVal(item: ToolListMaster, key: ColKey): string {
    switch (key) {
      case 'qrComponent': return item.kanban || item.qrCodeNew || '';
      case 'qrAssembly': return ''; // Assembly QR is stored in transactionStore assemblies
      case 'createdAt': return item.createdAt ? new Date(item.createdAt).toLocaleDateString('th-TH') : '';
      case 'qtyToolNew': return String(item.qtyToolNew || 0);
      case 'toolDrawing': case 'preSettingDrawing': return ''; // rendered as links
      default: return String((item as any)[key] || '');
    }
  }

  // Check if tool has drawing
  function getDrawing(toolCode: string) {
    return drawings.find(d => d.toolCode === toolCode);
  }

  // Check if tool has presetting (match by toolCode + machineNo)
  function getPresetting(toolCode: string, machineNo: string) {
    return preSettings.find(p => p.toolCode === toolCode && p.machineNo === machineNo);
  }

  // Check if presetting eligible
  function isPresettingEligible(toolCode: string) {
    return PRESETTING_PREFIXES.some(p => toolCode.startsWith(p));
  }

  // Filter
  const filteredData = useMemo(() => {
    const active = Object.entries(filters).filter(([_, v]) => v?.trim());
    if (active.length === 0) return toolLists;
    return toolLists.filter(item =>
      active.every(([key, val]) => getVal(item, key as ColKey).toLowerCase().includes(val!.toLowerCase()))
    );
  }, [toolLists, filters, drawings, preSettings]);

  // Pagination
  const totalPages = Math.ceil(filteredData.length / pageSize);
  const paginatedData = useMemo(() => {
    const s = (currentPage - 1) * pageSize;
    return filteredData.slice(s, s + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const updateFilter = (key: ColKey, value: string) => {
    setFilters(prev => { const n = { ...prev }; if (value) n[key] = value; else delete n[key]; return n; });
    setCurrentPage(1);
  };
  const clearFilters = () => { setFilters({}); setCurrentPage(1); };
  const activeCount = Object.values(filters).filter(v => v?.trim()).length;

  // Export Excel — only filtered rows
  const handleExport = () => {
    if (filteredData.length === 0) { return; }
    const data = filteredData.map(item => {
      const row: Record<string, any> = {};
      COLUMNS.forEach(col => {
        if (col.key === 'toolDrawing') {
          const d = getDrawing(item.toolCode);
          row[col.label] = d ? d.fileName : '';
        } else if (col.key === 'preSettingDrawing') {
          if (isPresettingEligible(item.toolCode)) {
            const p = getPresetting(item.toolCode, item.machineNo);
            row[col.label] = p ? p.fileName : '';
          } else row[col.label] = '';
        } else {
          row[col.label] = getVal(item, col.key);
        }
      });
      return row;
    });
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Kanban');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buf]), `Kanban_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const tableMinW = COLUMNS.reduce((s, c) => s + c.w, 0) + 20;

  return (
    <Layout>
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate('/tool-list')}><ArrowLeft className="h-4 w-4" /></Button>
            <div><h1 className="text-2xl font-bold">Kanban Viewer</h1><p className="text-slate-500">{filteredData.length.toLocaleString()} รายการ</p></div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExport}><FileSpreadsheet className="mr-2 h-4 w-4" />Export Excel ({filteredData.length})</Button>
            <Button variant={showFilters ? "default" : "outline"} size="sm" onClick={() => setShowFilters(!showFilters)}>
              <Filter className="mr-2 h-4 w-4" />Filter {activeCount > 0 && `(${activeCount})`}
            </Button>
            {activeCount > 0 && <Button variant="ghost" size="sm" onClick={clearFilters}><X className="mr-1 h-3 w-3" />ล้าง</Button>}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card><CardContent className="p-3"><p className="text-xs text-slate-500">ทั้งหมด</p><p className="text-xl font-bold">{toolLists.length}</p></CardContent></Card>
          <Card><CardContent className="p-3"><p className="text-xs text-slate-500">ผลลัพธ์</p><p className="text-xl font-bold text-blue-600">{filteredData.length}</p></CardContent></Card>
          <Card><CardContent className="p-3"><p className="text-xs text-slate-500">มี QR</p><p className="text-xl font-bold text-green-600">{toolLists.filter(t => t.kanban || t.qrCodeNew).length}</p></CardContent></Card>
          <Card><CardContent className="p-3"><p className="text-xs text-slate-500">มี Drawing</p><p className="text-xl font-bold text-purple-600">{drawings.length}</p></CardContent></Card>
        </div>

        {/* Fixed table — uses single <table> with fixed layout to prevent misalignment */}
        <Card>
          <CardContent className="p-0">
            <ScrollArea className="w-full">
              <div style={{ minWidth: tableMinW }}>
                <table className="w-full text-xs" style={{ tableLayout: 'fixed' }}>
                  <colgroup>
                    {COLUMNS.map(col => <col key={col.key} style={{ width: col.w }} />)}
                    <col style={{ width: 20 }} />
                  </colgroup>
                  <thead className="bg-slate-100 sticky top-0 z-10">
                    <tr>
                      {COLUMNS.map(col => (
                        <th key={col.key} className="p-2 text-left font-medium text-slate-700 truncate border-b">{col.label}</th>
                      ))}
                      <th className="p-2 border-b"></th>
                    </tr>
                    {showFilters && (
                      <tr className="bg-slate-50">
                        {COLUMNS.map(col => (
                          <td key={col.key} className="p-1">
                            {col.key !== 'toolDrawing' && col.key !== 'preSettingDrawing' ? (
                              <Input placeholder="..." value={filters[col.key] || ''} onChange={e => updateFilter(col.key, e.target.value)} className="h-6 text-xs" />
                            ) : null}
                          </td>
                        ))}
                        <td className="p-1"></td>
                      </tr>
                    )}
                  </thead>
                  <tbody>
                    {paginatedData.map(item => {
                      const qrComp = item.kanban || item.qrCodeNew || '';
                      const drawing = getDrawing(item.toolCode);
                      const isRegrind = item.toolCode.endsWith('-R');
                      const baseToolCode = isRegrind ? item.toolCode.replace(/-R$/, '') : item.toolCode;
                      const baseDrawing = isRegrind ? getDrawing(baseToolCode) : null;
                      const presettingEligible = isPresettingEligible(item.toolCode);
                      const presetting = presettingEligible ? getPresetting(item.toolCode, item.machineNo) : null;

                      return (
                        <tr key={item.id} className="border-b hover:bg-slate-50 h-9">
                          {/* QR No Component */}
                          <td className="px-2 py-1 truncate">
                            {qrComp ? <span className="font-mono text-blue-600 cursor-pointer hover:underline" onClick={() => navigate('/qr-generator')}>{qrComp}</span> : <span className="text-slate-300">-</span>}
                          </td>
                          {/* QR No Assembly */}
                          <td className="px-2 py-1 truncate"><span className="text-slate-300">-</span></td>
                          {/* Standard columns */}
                          <td className="px-2 py-1 truncate font-medium">{item.toolCode}</td>
                          <td className="px-2 py-1 truncate">{item.toolType}</td>
                          <td className="px-2 py-1 truncate">{item.lineNo}</td>
                          <td className="px-2 py-1 truncate">{item.machineNo}</td>
                          <td className="px-2 py-1 truncate">{item.set}</td>
                          <td className="px-2 py-1 truncate">{item.model}</td>
                          <td className="px-2 py-1 truncate">{item.processNo}</td>
                          <td className="px-2 py-1 truncate">{item.toolLife}</td>
                          <td className="px-2 py-1 truncate">{item.qtyToolNew}</td>
                          <td className="px-2 py-1 truncate">{item.makerToolNew}</td>
                          <td className="px-2 py-1 truncate">{item.supplierToolNew}</td>
                          <td className="px-2 py-1 truncate">{item.kanbanOn}</td>
                          {/* Tool Drawing */}
                          <td className="px-2 py-1 truncate">
                            {drawing ? (
                              <span className="text-blue-600 cursor-pointer hover:underline flex items-center gap-1" onClick={() => navigate('/tool-drawing/view')}>
                                <ExternalLink className="h-3 w-3" />{isRegrind ? 'Regrind' : 'Drawing'}
                              </span>
                            ) : baseDrawing ? (
                              <div className="space-y-0.5">
                                <span className="text-blue-600 cursor-pointer hover:underline flex items-center gap-1 text-xs" onClick={() => navigate('/tool-drawing/view')}>
                                  <ExternalLink className="h-3 w-3" />Original
                                </span>
                                <span className="text-orange-500 cursor-pointer hover:underline flex items-center gap-1 text-xs" onClick={() => navigate('/tool-drawing/view')}>
                                  <ExternalLink className="h-3 w-3" />Regrind
                                </span>
                              </div>
                            ) : <span className="text-slate-300">-</span>}
                          </td>
                          {/* Presetting Drawing */}
                          <td className="px-2 py-1 truncate">
                            {presettingEligible ? (
                              presetting ? (
                                <span className="text-purple-600 cursor-pointer hover:underline flex items-center gap-1" onClick={() => navigate('/tool-presetting/view')}>
                                  <ExternalLink className="h-3 w-3" />Presetting
                                </span>
                              ) : <span className="text-slate-400 text-xs">ไม่มี</span>
                            ) : <span className="text-slate-300">-</span>}
                          </td>
                          {/* Status */}
                          <td className="px-2 py-1"><Badge variant={item.status === 'APPROVED' ? 'default' : 'secondary'} className="text-xs">{item.status}</Badge></td>
                          {/* Created */}
                          <td className="px-2 py-1 truncate">{item.createdAt ? new Date(item.createdAt).toLocaleDateString('th-TH') : ''}</td>
                          <td></td>
                        </tr>
                      );
                    })}
                    {paginatedData.length === 0 && (
                      <tr><td colSpan={COLUMNS.length + 1} className="text-center py-12 text-slate-400">
                        <QrCode className="mx-auto h-12 w-12 mb-4" />ไม่พบข้อมูล
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>

            {/* Pagination */}
            {totalPages > 0 && (
              <div className="flex items-center justify-between px-4 py-3 border-t bg-slate-50">
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <span>แสดง</span>
                  <Select value={String(pageSize)} onValueChange={v => { setPageSize(Number(v)); setCurrentPage(1); }}>
                    <SelectTrigger className="w-20 h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>{PAGE_SIZES.map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
                  </Select>
                  <span>จาก {filteredData.length} (หน้า {currentPage}/{totalPages})</span>
                </div>
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" className="h-8" disabled={currentPage === 1} onClick={() => setCurrentPage(1)}>«</Button>
                  <Button variant="outline" size="sm" className="h-8" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>‹</Button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let page: number;
                    if (totalPages <= 5) page = i + 1;
                    else if (currentPage <= 3) page = i + 1;
                    else if (currentPage >= totalPages - 2) page = totalPages - 4 + i;
                    else page = currentPage - 2 + i;
                    return <Button key={page} variant={page === currentPage ? "default" : "outline"} size="sm" className="h-8 w-8" onClick={() => setCurrentPage(page)}>{page}</Button>;
                  })}
                  <Button variant="outline" size="sm" className="h-8" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(p => p + 1)}>›</Button>
                  <Button variant="outline" size="sm" className="h-8" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(totalPages)}>»</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
