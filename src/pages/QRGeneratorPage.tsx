import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  QrCode, Printer, RefreshCw, ArrowLeft, Download, Pencil, Search, Layers,
  Box, Save, Trash2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Layout } from '@/components/layout/Layout';
import QRCodeLib from 'qrcode';
import { useToolStore } from '@/stores/toolStore';
import { useTransactionStore } from '@/stores/transactionStore';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

// SA-prefixes for Assembly group
const SA_PREFIXES = ['SABC', 'SACH', 'SAC', 'SAD', 'SAR', 'SAT', 'SAB', 'SAN'];
const TOOLS_PER_PAGE = 4;

interface LabelItem {
  id: string;
  toolCode: string;
  toolType: string;
  lineNo: string;
  model: string;
  machineNo: string;
  operation: string;
  set: string;
  toolLife: string;
  qrValue: string;
  pcs: number;
  createdAt: string;
}

function isSAGroup(toolCode: string): boolean {
  return SA_PREFIXES.some(p => toolCode.startsWith(p));
}

// ============================================================
// Component Kanban Page (matches the uploaded image exactly)
// ============================================================
function ComponentKanbanPage({ items, pageNo, totalPages, headerInfo, qrUrls }: {
  items: LabelItem[];
  pageNo: number;
  totalPages: number;
  headerInfo: { lineNo: string; machineNo: string; set: string; model: string; operation: string };
  qrUrls: Record<string, string>;
}) {
  const displayDate = items[0]?.createdAt
    ? new Date(items[0].createdAt).toLocaleDateString('en-GB')
    : new Date().toLocaleDateString('en-GB');

  return (
    <div style={{
      width: '580px', fontFamily: 'Arial, Helvetica, sans-serif',
      border: '2px solid #000', background: '#fff', marginBottom: '16px',
    }}>
      {/* Row 1: COMPONENT KANBAN + Date */}
      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #000', padding: '6px 10px' }}>
        <span style={{ fontSize: '15px', fontWeight: 'bold', letterSpacing: '1px' }}>COMPONENT KANBAN</span>
        <span style={{ fontSize: '14px', fontWeight: 'bold' }}>{displayDate}</span>
      </div>
      {/* Row 2: ADVICS + page */}
      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #000', padding: '4px 10px' }}>
        <span style={{ fontSize: '14px', fontWeight: 'bold' }}>ADVICS MANUFACTURING</span>
        <span style={{ fontSize: '13px' }}>{pageNo}/{totalPages}</span>
      </div>
      {/* Row 3-5: Header info */}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
        <tbody>
          <tr style={{ borderBottom: '1px solid #000' }}>
            <td style={{ border: '1px solid #000', padding: '4px 8px', width: '60px', fontWeight: 'bold' }}>Set</td>
            <td style={{ border: '1px solid #000', padding: '4px 8px', width: '90px', fontWeight: 'bold' }}>Line No.</td>
            <td style={{ border: '1px solid #000', padding: '4px 8px', fontWeight: 'bold', textAlign: 'center' }}>{headerInfo.lineNo}</td>
            <td style={{ border: '1px solid #000', padding: '4px 8px', width: '80px', fontWeight: 'bold' }} rowSpan={3}>{headerInfo.model}</td>
          </tr>
          <tr style={{ borderBottom: '1px solid #000' }}>
            <td style={{ border: '1px solid #000', padding: '4px 8px', fontWeight: 'bold', fontSize: '20px', textAlign: 'center' }} rowSpan={2}>{headerInfo.set}</td>
            <td style={{ border: '1px solid #000', padding: '4px 8px', fontWeight: 'bold' }}>Machine</td>
            <td style={{ border: '1px solid #000', padding: '4px 8px', textAlign: 'center' }}>{headerInfo.machineNo}</td>
          </tr>
          <tr style={{ borderBottom: '2px solid #000' }}>
            <td style={{ border: '1px solid #000', padding: '4px 8px', fontWeight: 'bold' }}>Operation</td>
            <td style={{ border: '1px solid #000', padding: '4px 8px', textAlign: 'center' }}>{headerInfo.operation}</td>
          </tr>
        </tbody>
      </table>
      {/* Tool rows header */}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
        <thead>
          <tr style={{ borderBottom: '2px solid #000', fontWeight: 'bold' }}>
            <th style={{ border: '1px solid #000', padding: '6px', width: '50px' }}>No</th>
            <th style={{ border: '1px solid #000', padding: '6px' }}>TOOL CODE</th>
            <th style={{ border: '1px solid #000', padding: '6px', width: '60px' }}>Pcs</th>
            <th style={{ border: '1px solid #000', padding: '6px', width: '90px' }}>QR code</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={item.id} style={{ borderBottom: '1px solid #000' }}>
              <td style={{ border: '1px solid #000', padding: '8px', textAlign: 'center', fontWeight: 'bold', fontSize: '14px' }}>{i + 1}</td>
              <td style={{ border: '1px solid #000', padding: '6px 10px' }}>
                <div style={{ fontSize: '14px', fontWeight: 'bold' }}>{item.toolCode}</div>
                <div style={{ fontSize: '11px', color: '#555' }}>Tool type: &nbsp;&nbsp;&nbsp; {item.toolType}</div>
              </td>
              <td style={{ border: '1px solid #000', padding: '6px', textAlign: 'center', fontSize: '14px', fontWeight: 'bold' }}>{item.pcs}</td>
              <td style={{ border: '1px solid #000', padding: '4px', textAlign: 'center' }}>
                {qrUrls[item.id] ? (
                  <img src={qrUrls[item.id]} alt="QR" style={{ width: '70px', height: '70px', margin: '0 auto' }} />
                ) : (
                  <div style={{ width: '70px', height: '70px', background: '#f5f5f5', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', color: '#999' }}>No QR</div>
                )}
              </td>
            </tr>
          ))}
          {/* Fill empty rows to always show 4 */}
          {Array.from({ length: Math.max(0, TOOLS_PER_PAGE - items.length) }).map((_, i) => (
            <tr key={`empty-${i}`} style={{ borderBottom: '1px solid #000' }}>
              <td style={{ border: '1px solid #000', padding: '8px', textAlign: 'center', height: '70px' }}>&nbsp;</td>
              <td style={{ border: '1px solid #000', padding: '6px' }}>&nbsp;</td>
              <td style={{ border: '1px solid #000', padding: '6px' }}>&nbsp;</td>
              <td style={{ border: '1px solid #000', padding: '4px' }}>&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============================================================
// Main QR Generator Page
// ============================================================
export function QRGeneratorPage() {
  const navigate = useNavigate();
  const { toolLists, generateQRCodes, updateToolList, findByKanbanNo, deleteToolList } = useToolStore();
  const { assemblies, addAssembly, transactions } = useTransactionStore();
  const { user } = useAuthStore();
  const canDelete = user?.role === 'ADMIN' || user?.role === 'STAFF';

  const [isGenerating, setIsGenerating] = useState(false);
  const [searchKanban, setSearchKanban] = useState('');
  const [editItem, setEditItem] = useState<LabelItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LabelItem | null>(null);
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});

  // Build labels from tool lists
  const labels: LabelItem[] = useMemo(() =>
    toolLists.filter(tl => tl.status === 'DRAFT' || tl.status === 'APPROVED').map(item => ({
      id: item.id,
      toolCode: item.toolCode,
      toolType: item.toolType || '',
      lineNo: item.lineNo || 'L000',
      model: item.model || 'N/A',
      machineNo: item.machineNo || 'MC#00',
      operation: item.processNo || 'OP1',
      set: item.set || 'A',
      toolLife: item.toolLife || '7000',
      qrValue: item.kanban || item.qrCodeNew || '',
      pcs: item.qtyToolNew || 1,
      createdAt: item.createdAt,
    })),
  [toolLists]);

  // Generate QR data URLs
  useEffect(() => {
    const gen = async () => {
      const urls: Record<string, string> = {};
      for (const l of labels) {
        if (l.qrValue) {
          try { urls[l.id] = await QRCodeLib.toDataURL(l.qrValue, { width: 150, margin: 1 }); } catch {}
        }
      }
      setQrUrls(urls);
    };
    gen();
  }, [labels]);

  // Split into Group 1 (non-SA) and Group 2 (SA)
  const group1 = useMemo(() => labels.filter(l => !isSAGroup(l.toolCode)), [labels]);
  const group2 = useMemo(() => labels.filter(l => isSAGroup(l.toolCode)), [labels]);

  // Chunk into pages of max 4
  function chunkPages(items: LabelItem[]): LabelItem[][] {
    const pages: LabelItem[][] = [];
    for (let i = 0; i < items.length; i += TOOLS_PER_PAGE) {
      pages.push(items.slice(i, i + TOOLS_PER_PAGE));
    }
    return pages.length > 0 ? pages : [[]];
  }

  const group1Pages = useMemo(() => chunkPages(group1), [group1]);
  const group2Pages = useMemo(() => chunkPages(group2), [group2]);

  const totalLabels = labels.length;
  const generatedLabels = labels.filter(l => l.qrValue).length;
  const pendingLabels = totalLabels - generatedLabels;

  // Generate All pending
  const handleGenerateAll = async () => {
    setIsGenerating(true);
    let gen = 0;
    for (const item of toolLists) {
      if (item.status !== 'DRAFT' && item.status !== 'APPROVED') continue;
      if (item.qrCodeNew || item.kanban) continue;
      if (generateQRCodes(item.id)) gen++;
    }
    toast.success(gen > 0 ? `สร้าง QR Code สำเร็จ ${gen} รายการ` : 'ทุกรายการมี QR แล้ว');
    setIsGenerating(false);
  };

  // Search
  const handleSearchKanban = () => {
    if (!searchKanban.trim()) return;
    const item = findByKanbanNo(searchKanban.trim());
    if (item) {
      const label = labels.find(l => l.id === item.id);
      if (label) { setEditItem(label); toast.success(`พบ: ${item.toolCode}`); }
    } else toast.error(`ไม่พบ Kanban No.: ${searchKanban}`);
  };

  // Save edit
  const handleSaveEdit = () => {
    if (!editItem) return;
    updateToolList(editItem.id, {
      toolCode: editItem.toolCode, lineNo: editItem.lineNo, model: editItem.model,
      machineNo: editItem.machineNo, set: editItem.set, toolLife: editItem.toolLife,
    });
    toast.success(`บันทึกสำเร็จ`);
    setEditItem(null);
  };

  // Delete with safety check
  const handleDeleteQR = () => {
    if (!deleteTarget) return;
    const usedInTx = transactions.filter(t => t.kanbanNo === deleteTarget.qrValue);
    if (usedInTx.length > 0) {
      toast.error(`ไม่สามารถลบได้: QR นี้ถูกใช้ในประวัติเบิก-จ่ายแล้ว ${usedInTx.length} รายการ`);
      setDeleteTarget(null); return;
    }
    deleteToolList(deleteTarget.id);
    toast.success(`ลบ QR: ${deleteTarget.toolCode} สำเร็จ`);
    setDeleteTarget(null);
  };

  // Print single
  const handlePrintSingle = useCallback(async (label: LabelItem) => {
    if (!label.qrValue) { toast.error('ยังไม่มี QR Code'); return; }
    const qrUrl = await QRCodeLib.toDataURL(label.qrValue, { width: 150, margin: 1 });
    const d = label.createdAt ? new Date(label.createdAt).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB');
    const pw = window.open('', '_blank');
    if (!pw) { toast.error('Popup ถูกบล็อก'); return; }
    pw.document.write(`<html><head><title>Print - ${label.toolCode}</title>
      <style>@page{size:100mm 60mm;margin:2mm;}body{margin:0;font-family:Arial;}table{border-collapse:collapse;width:100%;}td,th{border:1px solid #000;padding:4px 6px;}</style></head><body>
      <div style="width:90mm;border:2px solid #000;">
        <div style="display:flex;justify-content:space-between;border-bottom:2px solid #000;padding:1mm 2mm;"><b style="font-size:9pt;">COMPONENT KANBAN</b><b style="font-size:8pt;">${d}</b></div>
        <div style="display:flex;justify-content:space-between;border-bottom:2px solid #000;padding:0.5mm 2mm;"><b style="font-size:8pt;">ADVICS MANUFACTURING</b><span style="font-size:7pt;">1/1</span></div>
        <table><tr><td><b>No</b></td><td><b>TOOL CODE</b></td><td><b>Pcs</b></td><td><b>QR code</b></td></tr>
        <tr><td style="text-align:center;font-weight:bold;">1</td><td><b>${label.toolCode}</b><br/><span style="font-size:8pt;color:#555;">Tool type: ${label.toolType}</span></td><td style="text-align:center;font-weight:bold;">${label.pcs}</td><td style="text-align:center;"><img src="${qrUrl}" style="width:18mm;height:18mm;"/></td></tr></table>
      </div><script>window.onload=function(){window.print();}</script></body></html>`);
    pw.document.close();
  }, []);

  // Print group pages
  const handlePrintGroup = useCallback(async (pages: LabelItem[][], groupName: string) => {
    const pw = window.open('', '_blank');
    if (!pw) { toast.error('Popup ถูกบล็อก'); return; }
    // Pre-generate QR URLs
    const urls: Record<string, string> = {};
    for (const page of pages) {
      for (const item of page) {
        if (item.qrValue) {
          try { urls[item.id] = await QRCodeLib.toDataURL(item.qrValue, { width: 150, margin: 1 }); } catch {}
        }
      }
    }
    const headerInfo = pages[0]?.[0] || { lineNo: '', machineNo: '', set: 'A', model: '', operation: '' };
    const totalPages = pages.length;
    pw.document.write(`<html><head><title>Print ${groupName}</title>
      <style>@page{size:A4 portrait;margin:10mm;}body{margin:0;font-family:Arial;}table{border-collapse:collapse;width:100%;}td,th{border:1px solid #000;padding:4px 8px;font-size:12pt;}.page{page-break-after:always;width:180mm;margin:0 auto;}</style></head><body>`);
    pages.forEach((pageItems, pi) => {
      const d = pageItems[0]?.createdAt ? new Date(pageItems[0].createdAt).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB');
      pw.document.write(`<div class="page"><div style="border:2px solid #000;">
        <div style="display:flex;justify-content:space-between;border-bottom:2px solid #000;padding:2mm 3mm;"><b style="font-size:12pt;letter-spacing:1px;">COMPONENT KANBAN</b><b style="font-size:11pt;">${d}</b></div>
        <div style="display:flex;justify-content:space-between;border-bottom:2px solid #000;padding:1mm 3mm;"><b style="font-size:11pt;">ADVICS MANUFACTURING</b><span style="font-size:10pt;">${pi+1}/${totalPages}</span></div>
        <table><tr><td style="width:15mm;"><b>Set</b></td><td style="width:25mm;"><b>Line No.</b></td><td style="text-align:center;"><b>${headerInfo.lineNo}</b></td><td style="width:25mm;" rowspan="3"><b>Model</b><br/>${headerInfo.model}</td></tr>
        <tr><td rowspan="2" style="text-align:center;font-size:18pt;font-weight:bold;">${headerInfo.set}</td><td><b>Machine</b></td><td style="text-align:center;">${headerInfo.machineNo}</td></tr>
        <tr><td><b>Operation</b></td><td style="text-align:center;">${headerInfo.operation}</td></tr></table>
        <table><tr style="font-weight:bold;"><th style="width:12mm;">No</th><th>TOOL CODE</th><th style="width:15mm;">Pcs</th><th style="width:25mm;">QR code</th></tr>`);
      pageItems.forEach((item, i) => {
        pw.document.write(`<tr><td style="text-align:center;font-weight:bold;">${i+1}</td><td><b>${item.toolCode}</b><br/><span style="font-size:9pt;color:#555;">Tool type: &nbsp; ${item.toolType}</span></td><td style="text-align:center;font-weight:bold;">${item.pcs}</td><td style="text-align:center;">${urls[item.id]?`<img src="${urls[item.id]}" style="width:20mm;height:20mm;"/>`:'—'}</td></tr>`);
      });
      // Fill empty rows
      for (let i = pageItems.length; i < TOOLS_PER_PAGE; i++) {
        pw.document.write(`<tr><td style="height:25mm;">&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>`);
      }
      pw.document.write(`</table></div></div>`);
    });
    pw.document.write(`<script>window.onload=function(){window.print();}</script></body></html>`);
    pw.document.close();
  }, []);

  // Render group tab content
  const renderGroupContent = (pages: LabelItem[][], groupName: string, borderColor: string) => {
    const allItems = pages.flat();
    if (allItems.length === 0) return (
      <div className="text-center py-12"><QrCode className="mx-auto h-12 w-12 text-slate-300 mb-4" /><p className="text-slate-500">ไม่มีรายการใน {groupName}</p></div>
    );
    const headerInfo = allItems[0] ? { lineNo: allItems[0].lineNo, machineNo: allItems[0].machineNo, set: allItems[0].set, model: allItems[0].model, operation: allItems[0].operation } : { lineNo: '', machineNo: '', set: 'A', model: '', operation: '' };
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Badge variant="outline">{allItems.length} tools, {pages.length} pages</Badge>
          <Button variant="outline" size="sm" onClick={() => handlePrintGroup(pages, groupName)}>
            <Printer className="mr-2 h-4 w-4" />Print {groupName} ({pages.length} pages)
          </Button>
        </div>
        <ScrollArea className="h-[700px]">
          <div className="space-y-6">
            {pages.map((pageItems, pi) => (
              <div key={pi}>
                <Badge className="mb-2">Page {pi + 1}/{pages.length}</Badge>
                <div className="flex justify-center">
                  <ComponentKanbanPage
                    items={pageItems}
                    pageNo={pi + 1}
                    totalPages={pages.length}
                    headerInfo={headerInfo}
                    qrUrls={qrUrls}
                  />
                </div>
                {/* Action buttons per item */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                  {pageItems.map(item => (
                    <div key={item.id} className={cn("flex items-center justify-between p-2 rounded border", item.qrValue ? borderColor : "border-slate-200")}>
                      <div>
                        <span className="text-sm font-medium">{item.toolCode}</span>
                        {item.qrValue && <span className="ml-2 font-mono text-xs text-blue-600">{item.qrValue}</span>}
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditItem({ ...item })}><Pencil className="h-3 w-3" /></Button>
                        {item.qrValue && <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handlePrintSingle(item)}><Printer className="h-3 w-3" /></Button>}
                        {item.qrValue && <Button variant="ghost" size="icon" className="h-7 w-7" onClick={async () => {
                          const link = document.createElement('a');
                          link.download = `qr-${item.toolCode}.png`;
                          link.href = qrUrls[item.id] || '';
                          if (link.href) link.click();
                        }}><Download className="h-3 w-3" /></Button>}
                        {canDelete && <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400" onClick={() => setDeleteTarget(item)}><Trash2 className="h-3 w-3" /></Button>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>
    );
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate('/tool-list')}><ArrowLeft className="h-4 w-4" /></Button>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">QR Code Generator</h1>
              <p className="text-slate-500">Component Kanban — Multi-page Layout</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleGenerateAll} disabled={isGenerating || pendingLabels === 0}>
              <RefreshCw className={cn("mr-2 h-4 w-4", isGenerating && "animate-spin")} />Generate All ({pendingLabels})
            </Button>
          </div>
        </div>

        <Card><CardContent className="p-4"><div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input placeholder="ค้นหา Kanban No." value={searchKanban} onChange={e => setSearchKanban(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') handleSearchKanban(); }} className="pl-10" />
          </div>
          <Button onClick={handleSearchKanban}>ค้นหา</Button>
        </div></CardContent></Card>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card><CardContent className="p-4"><p className="text-sm text-slate-500">ทั้งหมด</p><p className="text-2xl font-bold">{totalLabels}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Generated</p><p className="text-2xl font-bold text-green-600">{generatedLabels}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Pending</p><p className="text-2xl font-bold text-amber-600">{pendingLabels}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-slate-500">Group 1 / Group 2</p><p className="text-2xl font-bold">{group1.length} / {group2.length}</p></CardContent></Card>
        </div>

        <Tabs defaultValue="group1">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="group1"><Box className="mr-2 h-4 w-4" />Group 1 — Component ({group1.length})</TabsTrigger>
            <TabsTrigger value="group2"><Layers className="mr-2 h-4 w-4" />Group 2 — Assembly ({group2.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="group1">
            <Card><CardHeader><CardTitle>Group 1 — Tool Codes (ไม่ใช่ SA-prefix)</CardTitle></CardHeader>
              <CardContent>{renderGroupContent(group1Pages, 'Group 1', 'border-green-200')}</CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="group2">
            <Card><CardHeader><CardTitle>Group 2 — SA Prefix (SAD, SAR, SAT, SAB, SAC, SABC, SACH, SAN)</CardTitle></CardHeader>
              <CardContent>{renderGroupContent(group2Pages, 'Group 2', 'border-purple-200')}</CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Edit Dialog */}
        <Dialog open={!!editItem} onOpenChange={() => setEditItem(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>แก้ไข QR Code</DialogTitle></DialogHeader>
            {editItem && (
              <div className="space-y-4">
                {editItem.qrValue && <div className="p-3 bg-blue-50 rounded-lg"><p className="text-xs text-blue-600">Kanban No.</p><p className="font-mono font-bold text-blue-800">{editItem.qrValue}</p></div>}
                <div className="grid grid-cols-2 gap-3">
                  <div><Label className="text-xs">Tool Code</Label><Input value={editItem.toolCode} onChange={e => setEditItem({ ...editItem, toolCode: e.target.value })} /></div>
                  <div><Label className="text-xs">Line No.</Label><Input value={editItem.lineNo} onChange={e => setEditItem({ ...editItem, lineNo: e.target.value })} /></div>
                  <div><Label className="text-xs">Machine No.</Label><Input value={editItem.machineNo} onChange={e => setEditItem({ ...editItem, machineNo: e.target.value })} /></div>
                  <div><Label className="text-xs">Set</Label><Input value={editItem.set} onChange={e => setEditItem({ ...editItem, set: e.target.value })} /></div>
                  <div><Label className="text-xs">Model</Label><Input value={editItem.model} onChange={e => setEditItem({ ...editItem, model: e.target.value })} /></div>
                  <div><Label className="text-xs">Tool Life</Label><Input value={editItem.toolLife} onChange={e => setEditItem({ ...editItem, toolLife: e.target.value })} /></div>
                </div>
              </div>
            )}
            <DialogFooter><Button variant="outline" onClick={() => setEditItem(null)}>ยกเลิก</Button><Button onClick={handleSaveEdit}><Save className="mr-2 h-4 w-4" />บันทึก</Button></DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirm */}
        <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>ยืนยันการลบ QR Code</AlertDialogTitle>
              <AlertDialogDescription>ต้องการลบ <strong>{deleteTarget?.toolCode}</strong> ({deleteTarget?.qrValue}) หรือไม่?<br/>การลบจะถาวรไม่สามารถกู้คืนได้</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>ยกเลิก</AlertDialogCancel><AlertDialogAction onClick={handleDeleteQR} className="bg-red-600 hover:bg-red-700">ลบ</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
}
