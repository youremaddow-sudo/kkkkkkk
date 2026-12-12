import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ROLE_META } from '../data/seedData';
import { FeeCategory, FeeReceipt, PaymentMethod } from '../types/school';

type FeeTab = 'record' | 'unpaid' | 'closing' | 'reversals';

export default function FeeCollectionPage() {
  const {
    role,
    calendar,
    students,
    receipts,
    globalSearch,
    recordFeePayment,
    reverseReceipt,
    showToast,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<FeeTab>('record');
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || 'FS-2025-0104');
  const [category, setCategory] = useState<FeeCategory>('Tuition');
  const [amount, setAmount] = useState<number>(4500);
  const [discount, setDiscount] = useState<number>(0);
  const [fine, setFine] = useState<number>(0);
  const [method, setMethod] = useState<PaymentMethod>('Telebirr');
  const [reference, setReference] = useState('TB-99482710');

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<FeeReceipt | null>(null);
  const [reverseReason, setReverseReason] = useState('Duplicate entry');
  const [previewReceiptNo, setPreviewReceiptNo] = useState<string | null>(null);

  const canTransact = role === 'Admin' || role === 'Cashier';
  const query = globalSearch.trim().toLowerCase();

  const selectedStudent = students.find((s) => s.id === selectedStudentId) || students[0];
  const totalCalculated = Math.max(0, (Number(amount) || 0) - (Number(discount) || 0) + (Number(fine) || 0));

  const activeReceipt = previewReceiptNo ? receipts.find((r) => r.receiptNo === previewReceiptNo) : null;

  const filteredReceipts = useMemo(() => {
    return receipts.filter(
      (r) =>
        !query ||
        r.receiptNo.toLowerCase().includes(query) ||
        r.studentName.toLowerCase().includes(query) ||
        r.studentId.toLowerCase().includes(query)
    );
  }, [receipts, query]);

  const unpaidStudents = useMemo(
    () => students.filter((s) => s.feeStatus !== 'Paid'),
    [students]
  );

  const reversedReceipts = useMemo(
    () => receipts.filter((r) => r.status === 'Reversed'),
    [receipts]
  );

  // Compute Cashier Closing Totals from baseline + newly recorded non-reversed receipts
  const closingTotals = useMemo(() => {
    const baseCash = 18450;
    const baseTelebirr = 34200;
    const baseBank = 12500;
    const extraReceipts = receipts.filter(
      (r) =>
        r.status !== 'Reversed' &&
        !['FS-REC-2025-0841', 'FS-REC-2025-0840', 'FS-REC-2025-0839'].includes(r.receiptNo)
    );
    const cash =
      baseCash +
      extraReceipts.filter((r) => r.method === 'Cash').reduce((a, b) => a + b.totalPaidEtb, 0);
    const telebirr =
      baseTelebirr +
      extraReceipts.filter((r) => r.method === 'Telebirr').reduce((a, b) => a + b.totalPaidEtb, 0);
    const bank =
      baseBank +
      extraReceipts
        .filter((r) => r.method === 'Bank Transfer')
        .reduce((a, b) => a + b.totalPaidEtb, 0);
    return {
      cash,
      telebirr,
      bank,
      grand: cash + telebirr + bank,
    };
  }, [receipts]);

  const handleSavePayment = () => {
    if (!selectedStudent) return;
    const created = recordFeePayment({
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      gradeSection: `${selectedStudent.grade}-${selectedStudent.section}`,
      category,
      amountEtb: Number(amount) || 0,
      discountEtb: Number(discount) || 0,
      fineEtb: Number(fine) || 0,
      totalPaidEtb: totalCalculated,
      method,
      reference: reference.trim() || (method === 'Cash' ? 'Drawer #1' : 'REF-AUTO'),
      status: totalCalculated >= 4000 ? 'Paid' : 'Partial',
      parentPhone: selectedStudent.whatsappNumber,
    });
    setPreviewReceiptNo(created.receiptNo);
    setPaymentModalOpen(false);
  };

  const clearForm = () => {
    setAmount(0);
    setDiscount(0);
    setFine(0);
    setReference('');
    setPreviewReceiptNo(null);
  };

  const cleanDigits = (p: string) => p.replace(/[^0-9]/g, '');

  const previewData = activeReceipt
    ? {
        receiptNo: activeReceipt.receiptNo,
        studentName: activeReceipt.studentName,
        meta: `${activeReceipt.studentId} · ${activeReceipt.gradeSection}`,
        method: activeReceipt.reference
          ? `${activeReceipt.method} (${activeReceipt.reference})`
          : activeReceipt.method,
        category: `${activeReceipt.category} Fee`,
        amount: activeReceipt.amountEtb,
        discount: activeReceipt.discountEtb,
        fine: activeReceipt.fineEtb,
        total: activeReceipt.totalPaidEtb,
        cashier: activeReceipt.cashier,
        date: calendar === 'Ethiopian' ? activeReceipt.dateEthiopian : activeReceipt.dateGregorian,
        phone: activeReceipt.parentPhone,
      }
    : {
        receiptNo: `FS-REC-2025-0${842 + receipts.length - 3}`,
        studentName: selectedStudent?.name || 'Abdiwahab Hassan',
        meta: `${selectedStudent?.id || 'FS-2025-0104'} · ${selectedStudent?.grade || 'Grade 10'}-${selectedStudent?.section || 'A'}`,
        method: reference ? `${method} (${reference})` : method,
        category: `${category} Fee`,
        amount: Number(amount) || 0,
        discount: Number(discount) || 0,
        fine: Number(fine) || 0,
        total: totalCalculated,
        cashier: ROLE_META[role].displayName,
        date: calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : '14 May 2025',
        phone: selectedStudent?.whatsappNumber || '+251915550142',
      };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
            Fee Collection &amp; Cashier Closing
          </h1>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 mt-0.5">
            Jigjiga Campus · Academic Year 2024/2025 · Currency: Ethiopian Birr (ETB)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('closing')}
            className="h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-surface-container-low dark:hover:bg-inverse-surface text-sm font-medium flex items-center gap-2 transition-all whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">point_of_sale</span>
            <span>Daily Closing</span>
          </button>
          {canTransact && (
            <button
              type="button"
              onClick={() => setPaymentModalOpen(true)}
              className="h-10 px-4 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Record Payment</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="no-print flex items-center gap-2 border-b border-outline-variant dark:border-outline overflow-x-auto">
        {[
          { id: 'record', label: 'Record Payment' },
          { id: 'unpaid', label: `Unpaid & Overdue (${unpaidStudents.length})` },
          { id: 'closing', label: 'Daily Cashier Closing' },
          { id: 'reversals', label: `Reversal Log (${reversedReceipts.length})` },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as FeeTab)}
              className={`px-4 py-2.5 text-sm whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? 'border-primary dark:border-inverse-primary text-primary dark:text-inverse-primary font-bold'
                  : 'border-transparent text-on-surface-variant dark:text-inverse-on-surface/70 hover:text-primary font-medium'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'record' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (8 cols) */}
          <div className="no-print lg:col-span-8 flex flex-col gap-6">
            {/* Record Fee Payment Form */}
            {canTransact && (
              <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col gap-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="font-display text-lg font-semibold">Record Fee Payment (ETB)</h2>
                  <span className="px-3 py-1 rounded-full bg-primary-fixed/50 text-on-primary-fixed-variant text-[11px] font-semibold font-mono">
                    Next Receipt: FS-REC-2025-0{842 + receipts.length - 3}
                  </span>
                </div>

                {/* Student Selector */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                    Select Student
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-primary dark:text-inverse-primary text-[20px]">
                      person_search
                    </span>
                    <select
                      value={selectedStudentId}
                      onChange={(e) => {
                        setSelectedStudentId(e.target.value);
                        setPreviewReceiptNo(null);
                      }}
                      className="w-full h-11 pl-10 pr-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                    >
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {s.id} ({s.grade}-{s.section})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Fee Category Buttons */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                    Fee Category
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(['Tuition', 'Registration', 'Exam', 'Transport'] as FeeCategory[]).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setCategory(cat);
                          setPreviewReceiptNo(null);
                        }}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                          category === cat
                            ? 'bg-primary-container text-on-primary'
                            : 'border border-outline-variant dark:border-outline text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low dark:hover:bg-inverse-surface'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Amount, Discount, Fine */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                      Payment Amount (ETB)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        value={amount}
                        onChange={(e) => {
                          setAmount(Number(e.target.value));
                          setPreviewReceiptNo(null);
                        }}
                        className="w-full h-10 pl-3 pr-12 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary-container"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-on-surface-variant">
                        ETB
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                      Discount (ETB)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={discount}
                      onChange={(e) => {
                        setDiscount(Number(e.target.value));
                        setPreviewReceiptNo(null);
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                      Late Fine (ETB)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={fine}
                      onChange={(e) => {
                        setFine(Number(e.target.value));
                        setPreviewReceiptNo(null);
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                    />
                  </div>
                </div>

                {/* Payment Method & Ref */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                      Payment Method
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Cash', 'Telebirr', 'Bank Transfer'] as PaymentMethod[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setMethod(m);
                            setPreviewReceiptNo(null);
                          }}
                          className={`h-10 rounded-lg text-xs transition-all px-2 truncate ${
                            method === m
                              ? 'bg-primary-fixed/50 border border-primary text-primary font-bold'
                              : 'border border-outline-variant dark:border-outline text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low dark:hover:bg-inverse-surface font-medium'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                      Reference Number
                    </label>
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => {
                        setReference(e.target.value);
                        setPreviewReceiptNo(null);
                      }}
                      placeholder="e.g. TB-99482710"
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                    />
                  </div>
                </div>

                {/* Form Actions */}
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-outline-variant/60 dark:border-outline">
                  <button
                    type="button"
                    onClick={clearForm}
                    className="h-10 px-4 rounded-lg border border-outline-variant dark:border-outline text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low transition-all"
                  >
                    Clear Form
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePayment}
                    className="h-10 px-5 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium flex items-center gap-2 transition-all active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[18px]">check_circle</span>
                    <span>Save &amp; Issue Receipt</span>
                  </button>
                </div>
              </section>
            )}

            {/* Recent Receipts & Transactions Table */}
            <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">Recent Receipts &amp; Transactions</h2>
                <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                  Today · {calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : '14 May 2025'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-surface-container-low/60 dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                      <th className="py-3 px-4">Receipt #</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Amount (ETB)</th>
                      <th className="py-3 px-4">Method / Ref</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60 dark:divide-outline text-sm">
                    {filteredReceipts.map((rec) => {
                      const isReversed = rec.status === 'Reversed';
                      return (
                        <tr
                          key={rec.receiptNo}
                          onClick={() => setPreviewReceiptNo(rec.receiptNo)}
                          className={`cursor-pointer transition-colors ${
                            isReversed
                              ? 'bg-surface-container-low/20 dark:bg-inverse-surface/30'
                              : 'hover:bg-surface-container-low/40 dark:hover:bg-inverse-surface/50'
                          }`}
                        >
                          <td
                            className={`py-3.5 px-4 font-mono text-xs font-semibold ${
                              isReversed
                                ? 'text-on-surface-variant line-through'
                                : 'text-primary dark:text-inverse-primary'
                            }`}
                          >
                            {rec.receiptNo}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium">{rec.studentName}</div>
                            <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                              {rec.studentId} · {rec.gradeSection}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">{rec.category}</td>
                          <td className="py-3.5 px-4 font-semibold">
                            {rec.totalPaidEtb.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
                          </td>
                          <td className="py-3.5 px-4">
                            <div>{rec.method}</div>
                            <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                              {rec.reference}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {rec.status === 'Paid' && (
                              <span className="px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold">
                                Paid
                              </span>
                            )}
                            {rec.status === 'Partial' && (
                              <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold">
                                Partial
                              </span>
                            )}
                            {rec.status === 'Reversed' && (
                              <span className="px-2.5 py-1 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold whitespace-nowrap">
                                Reversed ({rec.reversalReason || 'Void'})
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            {isReversed ? (
                              <span className="text-[11px] font-semibold text-on-surface-variant">
                                Locked
                              </span>
                            ) : (
                              <div className="flex items-center justify-end gap-2">
                                <a
                                  href={`https://wa.me/${cleanDigits(rec.parentPhone)}?text=${encodeURIComponent(
                                    rec.status === 'Partial'
                                      ? `Reminder: ${rec.studentName} has a partial fee receipt ${rec.receiptNo} (${rec.totalPaidEtb.toLocaleString()} ETB paid).`
                                      : `Fatuga School Receipt ${rec.receiptNo} for ${rec.studentName} - Total Paid: ${rec.totalPaidEtb.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`px-3 py-1.5 rounded-lg font-medium text-xs flex items-center gap-1 transition-all whitespace-nowrap ${
                                    rec.status === 'Partial'
                                      ? 'bg-secondary-fixed text-on-secondary-fixed border border-outline-variant'
                                      : 'border border-primary text-primary dark:text-inverse-primary hover:bg-primary-fixed/40'
                                  }`}
                                >
                                  <span className="material-symbols-outlined text-[15px]">chat</span>
                                  <span>{rec.status === 'Partial' ? 'Send Reminder' : 'Send Receipt'}</span>
                                </a>
                                {canTransact && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReverseTarget(rec);
                                      setReverseReason('Duplicate entry');
                                    }}
                                    className="px-3 py-1.5 rounded-lg border border-outline-variant dark:border-outline hover:border-error hover:text-error text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface transition-all"
                                  >
                                    Reverse
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            {/* Printable Receipt Preview Card */}
            <section className="print-only bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-dashed border-outline-variant dark:border-outline pb-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-primary dark:text-inverse-primary">
                    Fatuga School
                  </h3>
                  <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                    Jigjiga Campus · Official Receipt
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-inverse-surface font-mono text-xs font-semibold">
                  #{previewData.receiptNo}
                </span>
              </div>

              <div className="flex flex-col gap-2 text-xs border-b border-dashed border-outline-variant dark:border-outline pb-4">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Student Name:</span>
                  <span className="font-semibold">{previewData.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">
                    Student ID &amp; Grade:
                  </span>
                  <span className="font-medium">{previewData.meta}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Payment Method:</span>
                  <span className="font-medium">{previewData.method}</span>
                </div>
              </div>

              {/* Itemized ETB Breakdown */}
              <div className="flex flex-col gap-2 text-sm border-b border-dashed border-outline-variant dark:border-outline pb-4 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">
                    {previewData.category}
                  </span>
                  <span className="font-medium">
                    {previewData.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Discount</span>
                  <span>-{previewData.discount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Late Fine</span>
                  <span>+{previewData.fine.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-outline-variant/50 dark:border-outline font-display text-base font-bold text-primary dark:text-inverse-primary">
                  <span>Total Paid</span>
                  <span>{previewData.total.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                <span>
                  Cashier: <strong className="text-on-surface dark:text-inverse-on-surface">{previewData.cashier}</strong>
                </span>
                <span>{previewData.date}</span>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="no-print w-full h-10 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                <span className="material-symbols-outlined text-[18px]">print</span>
                <span>Print Receipt</span>
              </button>
              <a
                href={`https://wa.me/${cleanDigits(previewData.phone)}?text=${encodeURIComponent(
                  `Fatuga School Receipt ${previewData.receiptNo} for ${previewData.studentName} - Total Paid: ${previewData.total.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="no-print w-full h-10 rounded-lg border border-primary text-primary dark:text-inverse-primary hover:bg-primary-fixed/40 text-sm font-medium flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                <span className="material-symbols-outlined text-[18px]">chat</span>
                <span>Send Receipt via WhatsApp</span>
              </a>
            </section>

            {/* Today's Cashier Closing Summary Card */}
            <section className="no-print bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col gap-4 tabular-nums">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold">Today's Cashier Closing</h3>
                <span className="material-symbols-outlined text-secondary dark:text-secondary-fixed-dim text-[20px]">
                  account_balance_wallet
                </span>
              </div>
              <div className="flex flex-col gap-2.5 text-sm">
                <div className="flex items-center justify-between py-1.5 border-b border-outline-variant/50 dark:border-outline">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Cash Total</span>
                  <span className="font-semibold">
                    {closingTotals.cash.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-outline-variant/50 dark:border-outline">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Telebirr Total</span>
                  <span className="font-semibold">
                    {closingTotals.telebirr.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-outline-variant/50 dark:border-outline">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Bank Total</span>
                  <span className="font-semibold">
                    {closingTotals.bank.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 font-display text-lg font-bold text-primary dark:text-inverse-primary">
                  <span>Grand Total</span>
                  <span>
                    {closingTotals.grand.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'unpaid' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Unpaid &amp; Partially Paid Balances</h2>
            <span className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
              {unpaidStudents.length} accounts with balance due
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Grade</th>
                  <th className="py-3 px-4 text-right">Billed (ETB)</th>
                  <th className="py-3 px-4 text-right">Paid (ETB)</th>
                  <th className="py-3 px-4 text-right">Balance Due (ETB)</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 dark:divide-outline text-sm">
                {unpaidStudents.map((s) => {
                  const due = Math.max(0, s.totalBilledEtb - s.paidEtb);
                  return (
                    <tr key={s.id} className="hover:bg-surface-container-low/40 dark:hover:bg-inverse-surface/40">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold">{s.name}</div>
                        <div className="font-mono text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                          {s.id}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {s.grade} - {s.section}
                      </td>
                      <td className="py-3.5 px-4 text-right">{s.totalBilledEtb.toLocaleString()}</td>
                      <td className="py-3.5 px-4 text-right">{s.paidEtb.toLocaleString()}</td>
                      <td className="py-3.5 px-4 text-right font-bold text-error">{due.toLocaleString()}</td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={`https://wa.me/${cleanDigits(s.whatsappNumber)}?text=${encodeURIComponent(
                              `Hello ${s.fatherName}, reminder for ${s.name} (${s.id}): balance due is ${due.toLocaleString()} ETB at Fatuga School.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-secondary-container text-on-secondary-fixed text-xs font-semibold"
                          >
                            WhatsApp Reminder
                          </a>
                          {canTransact && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStudentId(s.id);
                                setAmount(due);
                                setActiveTab('record');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-medium"
                            >
                              Collect
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'closing' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-6 tabular-nums">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant dark:border-outline pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold">Daily Cashier Closing Reconciliation</h2>
              <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                Cashier: {ROLE_META[role].displayName} ·{' '}
                {calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : '14 May 2025'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                showToast('Daily cashier shift reconciled & locked for audit.');
              }}
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary"
            >
              Submit &amp; Lock Shift Closing
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline">
              <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">Cash Drawer</div>
              <div className="font-display text-2xl font-bold mt-1">
                {closingTotals.cash.toLocaleString()} ETB
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline">
              <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">Telebirr Wallet</div>
              <div className="font-display text-2xl font-bold mt-1">
                {closingTotals.telebirr.toLocaleString()} ETB
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline">
              <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">CBE / Bank</div>
              <div className="font-display text-2xl font-bold mt-1">
                {closingTotals.bank.toLocaleString()} ETB
              </div>
            </div>
            <div className="p-4 rounded-xl bg-primary-fixed/40 border border-primary/20">
              <div className="text-xs text-on-primary-fixed-variant font-semibold">Grand Total</div>
              <div className="font-display text-2xl font-bold text-primary dark:text-inverse-primary mt-1">
                {closingTotals.grand.toLocaleString()} ETB
              </div>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'reversals' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline">
            <h2 className="font-display text-lg font-semibold">Receipt Reversal Audit Log</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                  <th className="py-3 px-4">Receipt #</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Amount (ETB)</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 dark:divide-outline text-sm">
                {reversedReceipts.map((r) => (
                  <tr key={r.receiptNo}>
                    <td className="py-3.5 px-4 font-mono text-xs line-through">{r.receiptNo}</td>
                    <td className="py-3.5 px-4">{r.studentName}</td>
                    <td className="py-3.5 px-4 font-semibold">{r.totalPaidEtb.toLocaleString()} ETB</td>
                    <td className="py-3.5 px-4">{r.method}</td>
                    <td className="py-3.5 px-4 text-error font-medium">{r.reversalReason || 'Voided'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Record Payment Quick Modal */}
      {paymentModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4"
        >
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl w-full max-w-2xl p-6 flex flex-col gap-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-outline-variant/60 dark:border-outline pb-4">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display text-lg font-semibold">Record Fee Payment (ETB)</h2>
                <span className="px-3 py-1 rounded-full bg-primary-fixed/50 text-on-primary-fixed-variant text-[11px] font-semibold font-mono">
                  Next Receipt: FS-REC-2025-0{842 + receipts.length - 3}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setPaymentModalOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">Select Student</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.id} ({s.grade}-{s.section})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Amount (ETB)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Method</label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                >
                  <option value="Telebirr">Telebirr</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Reference</label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant/60 dark:border-outline">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="h-10 px-4 rounded-lg border border-outline-variant text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePayment}
                className="h-10 px-5 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span>Save &amp; Issue Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reverse Receipt Reason Modal */}
      {reverseTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4"
        >
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-lg font-semibold">Reverse Receipt {reverseTarget.receiptNo}</h3>
            <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
              Provide an audit reason for reversing {reverseTarget.totalPaidEtb.toLocaleString()} ETB for{' '}
              {reverseTarget.studentName}.
            </p>
            <input
              type="text"
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="e.g., Duplicate entry or wrong student account"
              className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
            />
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  reverseReceipt(reverseTarget.receiptNo, reverseReason.trim() || 'Duplicate entry');
                  setReverseTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-error text-on-error text-sm font-medium"
              >
                Confirm Reversal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
