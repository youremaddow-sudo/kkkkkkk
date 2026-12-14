import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { POSITION_META } from '../data/seedData';
import { FeeAccountRecord, FeeCategory, FeeReceipt, PaymentMethod } from '../types/school';

type FeeTab = 'record' | 'accounts' | 'closing' | 'reversals';

export default function FeeCollectionPage() {
  const {
    position,
    userAccount,
    calendar,
    students,
    feeAccounts,
    receipts,
    closings,
    globalSearch,
    saveFeeAccount,
    recordFeePayment,
    reverseReceipt,
    submitDailyClosing,
    showToast,
  } = useSchool();

  const canEditFinance = position === 'finance';
  const isParent = position === 'parent';
  const meta = POSITION_META[position];

  const [activeTab, setActiveTab] = useState<FeeTab>(isParent || !canEditFinance ? 'accounts' : 'record');
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('');
  const [nameSearch, setNameSearch] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [category, setCategory] = useState<FeeCategory>('Tuition');
  const [amount, setAmount] = useState<number>(4500);
  const [discount, setDiscount] = useState<number>(0);
  const [fine, setFine] = useState<number>(0);
  const [method, setMethod] = useState<PaymentMethod>('Telebirr');
  const [reference, setReference] = useState('TB-99482710');

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<FeeReceipt | null>(null);
  const [reverseReason, setReverseReason] = useState('Duplicate entry');
  const [previewReceiptNo, setPreviewReceiptNo] = useState<string | null>(receipts[0]?.receiptNo || null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [savingBilling, setSavingBilling] = useState(false);
  const [savingClosing, setSavingClosing] = useState(false);
  const [reversing, setReversing] = useState(false);

  // Edit / Setup Fee Account billing modal (Finance only)
  const [billingTarget, setBillingTarget] = useState<{
    studentId: string;
    studentName: string;
    classId: string;
    gradeSection: string;
    parentName: string;
    parentPhone: string;
    whatsappNumber: string;
    parentGmail: string;
    totalBilledEtb: number;
    paidEtb: number;
    lastPaymentDate: string;
    lastPaymentDateEth: string;
  } | null>(null);
  const [billingAmount, setBillingAmount] = useState<number>(4500);

  const query = (nameSearch || globalSearch).trim().toLowerCase();
  const activeStudents = useMemo(() => students.filter((s) => !s.archived), [students]);

  const availableGrades = useMemo(() => {
    const set = new Set<string>();
    for (const s of activeStudents) set.add(s.grade);
    for (const f of feeAccounts) {
      const g = f.gradeSection.split(' - ')[0]?.trim();
      if (g) set.add(g);
    }
    return Array.from(set).sort((a, b) => {
      const na = Number(a.match(/\d+/)?.[0] || 99);
      const nb = Number(b.match(/\d+/)?.[0] || 99);
      return na - nb || a.localeCompare(b);
    });
  }, [activeStudents, feeAccounts]);

  const availableSections = useMemo(() => {
    if (!selectedGrade) return [];
    const set = new Set<string>();
    for (const s of activeStudents) {
      if (s.grade === selectedGrade) set.add(s.section);
    }
    for (const f of feeAccounts) {
      const [g, sec] = f.gradeSection.split(' - ').map((x) => x.trim());
      if (g === selectedGrade && sec) set.add(sec);
    }
    return Array.from(set).sort();
  }, [activeStudents, feeAccounts, selectedGrade]);

  const hasGradeAndSection = Boolean(selectedGrade && selectedSection);
  const targetGradeSection = hasGradeAndSection ? `${selectedGrade} - ${selectedSection}` : '';

  // Merge active students with separated feeAccounts
  const mergedFeeAccounts = useMemo(() => {
    const accountMap = new Map<string, FeeAccountRecord>();
    for (const acc of feeAccounts) {
      accountMap.set(acc.studentId, acc);
    }
    const list: (FeeAccountRecord & { hasRecord: boolean; archived?: boolean })[] = [];

    for (const s of students) {
      const existing = accountMap.get(s.id);
      if (existing) {
        list.push({ ...existing, hasRecord: true, archived: s.archived });
        accountMap.delete(s.id);
      } else if (!s.archived) {
        list.push({
          studentId: s.id,
          studentName: s.name,
          classId: s.classId,
          gradeSection: `${s.grade} - ${s.section}`,
          parentName: s.fatherName,
          parentPhone: s.fatherPhone,
          whatsappNumber: s.whatsappNumber,
          parentGmail: s.parentGmail,
          totalBilledEtb: 4500,
          paidEtb: 0,
          feeStatus: 'Unpaid',
          lastPaymentDate: '—',
          lastPaymentDateEth: '—',
          updatedByUid: '',
          hasRecord: false,
          archived: false,
        });
      }
    }

    for (const leftover of accountMap.values()) {
      list.push({ ...leftover, hasRecord: true });
    }

    return list;
  }, [students, feeAccounts]);

  // Collection Percentage per Grade & Section (never lists individual students)
  const gradeSectionStats = useMemo(() => {
    const groups = new Map<
      string,
      {
        gradeSection: string;
        grade: string;
        section: string;
        count: number;
        billed: number;
        paid: number;
      }
    >();
    for (const acc of mergedFeeAccounts) {
      if (acc.archived) continue;
      const [g = 'Other', sec = 'A'] = acc.gradeSection.split(' - ').map((x) => x.trim());
      const prev = groups.get(acc.gradeSection) || {
        gradeSection: acc.gradeSection,
        grade: g,
        section: sec,
        count: 0,
        billed: 0,
        paid: 0,
      };
      prev.count += 1;
      prev.billed += acc.totalBilledEtb;
      prev.paid += Math.min(acc.paidEtb, acc.totalBilledEtb);
      groups.set(acc.gradeSection, prev);
    }
    return Array.from(groups.values())
      .map((item) => ({
        ...item,
        remaining: Math.max(0, item.billed - item.paid),
        pct: item.billed > 0 ? Math.min(100, Math.round((item.paid / item.billed) * 100)) : 0,
      }))
      .sort((a, b) => a.gradeSection.localeCompare(b.gradeSection));
  }, [mergedFeeAccounts]);

  // Scoped students ONLY after choosing Grade + Section (unless Parent role)
  const scopedPickerStudents = useMemo(() => {
    if (!hasGradeAndSection) return [];
    return activeStudents.filter((s) => {
      if (s.grade !== selectedGrade || s.section !== selectedSection) return false;
      if (
        query &&
        !s.name.toLowerCase().includes(query) &&
        !s.id.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [activeStudents, hasGradeAndSection, selectedGrade, selectedSection, query]);

  const scopedFeeAccounts = useMemo(() => {
    if (isParent) return mergedFeeAccounts;
    if (!hasGradeAndSection) return [];
    return mergedFeeAccounts.filter((a) => {
      if (a.archived) return false;
      if (a.gradeSection !== targetGradeSection) return false;
      if (
        query &&
        !a.studentName.toLowerCase().includes(query) &&
        !a.studentId.toLowerCase().includes(query) &&
        !a.parentName.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [isParent, hasGradeAndSection, mergedFeeAccounts, targetGradeSection, query]);

  const selectedStudent = scopedPickerStudents.find((s) => s.id === selectedStudentId) || scopedPickerStudents[0];
  const selectedFeeAccount = selectedStudent
    ? mergedFeeAccounts.find((a) => a.studentId === selectedStudent.id)
    : undefined;
  const totalCalculated = Math.max(0, (Number(amount) || 0) - (Number(discount) || 0) + (Number(fine) || 0));

  const activeReceipt = previewReceiptNo ? receipts.find((r) => r.receiptNo === previewReceiptNo) : null;

  const filteredReceipts = useMemo(() => {
    return receipts.filter((r) => {
      if (!isParent && hasGradeAndSection && r.gradeSection !== targetGradeSection) return false;
      if (
        query &&
        !r.receiptNo.toLowerCase().includes(query) &&
        !r.studentName.toLowerCase().includes(query) &&
        !r.studentId.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [receipts, isParent, hasGradeAndSection, targetGradeSection, query]);

  const unpaidAccounts = useMemo(
    () => mergedFeeAccounts.filter((a) => !a.archived && a.feeStatus !== 'Paid'),
    [mergedFeeAccounts]
  );

  const reversedReceipts = useMemo(
    () => receipts.filter((r) => r.status === 'Reversed'),
    [receipts]
  );

  // Live daily cashier totals from non-reversed Firestore receipts
  const closingTotals = useMemo(() => {
    const active = receipts.filter((r) => r.status !== 'Reversed');
    const cash = active.filter((r) => r.method === 'Cash').reduce((a, b) => a + b.totalPaidEtb, 0);
    const telebirr = active.filter((r) => r.method === 'Telebirr').reduce((a, b) => a + b.totalPaidEtb, 0);
    const bank = active.filter((r) => r.method === 'Bank Transfer').reduce((a, b) => a + b.totalPaidEtb, 0);
    return {
      cash,
      telebirr,
      bank,
      grand: cash + telebirr + bank,
    };
  }, [receipts]);

  const cleanDigits = (p: string) => p.replace(/[^0-9]/g, '');

  const formatFeeStatus = (status: FeeAccountRecord['feeStatus']) =>
    status === 'Partially Paid' ? 'Partial' : status;

  const handleSavePayment = async () => {
    if (!canEditFinance || !selectedStudent) {
      showToast('Select Grade, Section, and a student first.', 'error');
      return;
    }
    if (totalCalculated <= 0) {
      showToast('Total payment amount must be greater than 0 ETB.', 'error');
      return;
    }
    const totalBilled = selectedFeeAccount?.totalBilledEtb ?? 4500;
    const currentPaid = selectedFeeAccount?.paidEtb ?? 0;
    const isNowPaid = currentPaid + totalCalculated >= totalBilled;

    setSavingPayment(true);
    try {
      const created = await recordFeePayment({
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        classId: selectedStudent.classId,
        gradeSection: `${selectedStudent.grade} - ${selectedStudent.section}`,
        parentGmail: selectedStudent.parentGmail,
        parentPhone: selectedStudent.whatsappNumber || selectedStudent.fatherPhone,
        category,
        amountEtb: Number(amount) || 0,
        discountEtb: Number(discount) || 0,
        fineEtb: Number(fine) || 0,
        totalPaidEtb: totalCalculated,
        method,
        reference: reference.trim() || (method === 'Cash' ? 'Drawer #1' : 'REF-AUTO'),
        status: isNowPaid ? 'Paid' : 'Partial',
      });

      if (created) {
        setPreviewReceiptNo(created.receiptNo);
      }
      setPaymentModalOpen(false);
    } catch {
      // SchoolContext toast handles errors
    } finally {
      setSavingPayment(false);
    }
  };

  const handleSaveBillingAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditFinance || !billingTarget) return;
    setSavingBilling(true);
    try {
      await saveFeeAccount({
        studentId: billingTarget.studentId,
        studentName: billingTarget.studentName,
        classId: billingTarget.classId,
        gradeSection: billingTarget.gradeSection,
        parentName: billingTarget.parentName,
        parentPhone: billingTarget.parentPhone,
        whatsappNumber: billingTarget.whatsappNumber,
        parentGmail: billingTarget.parentGmail,
        totalBilledEtb: Math.max(0, Number(billingAmount) || 0),
        paidEtb: billingTarget.paidEtb,
        feeStatus:
          billingTarget.paidEtb >= Math.max(0, Number(billingAmount) || 0)
            ? 'Paid'
            : billingTarget.paidEtb > 0
              ? 'Partially Paid'
              : 'Unpaid',
        lastPaymentDate: billingTarget.lastPaymentDate,
        lastPaymentDateEth: billingTarget.lastPaymentDateEth,
      });
      setBillingTarget(null);
    } catch {
      // toast handles error
    } finally {
      setSavingBilling(false);
    }
  };

  const handleSubmitClosing = async (locked: boolean) => {
    if (!canEditFinance) return;
    setSavingClosing(true);
    try {
      await submitDailyClosing({
        id: `CLOSE-2025-05-14`,
        dateGregorian: '14 May 2025',
        dateEthiopian: 'Ginbot 6, 2017 E.C.',
        cashTotalEtb: closingTotals.cash,
        telebirrTotalEtb: closingTotals.telebirr,
        bankTotalEtb: closingTotals.bank,
        grandTotalEtb: closingTotals.grand,
        locked,
      });
    } catch {
      // toast handles error
    } finally {
      setSavingClosing(false);
    }
  };

  const clearForm = () => {
    setAmount(0);
    setDiscount(0);
    setFine(0);
    setReference('');
    setPreviewReceiptNo(null);
  };

  const nextReceiptPreview = `FS-REC-2025-0${842 + receipts.length}`;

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
        receiptNo: nextReceiptPreview,
        studentName: selectedStudent?.name || 'Student',
        meta: `${selectedStudent?.id || '—'} · ${selectedStudent?.grade || 'Grade'} - ${selectedStudent?.section || 'A'}`,
        method: reference ? `${method} (${reference})` : method,
        category: `${category} Fee`,
        amount: Number(amount) || 0,
        discount: Number(discount) || 0,
        fine: Number(fine) || 0,
        total: totalCalculated,
        cashier: userAccount?.displayName || 'Finance Officer',
        date: calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : '14 May 2025',
        phone: selectedStudent?.whatsappNumber || '+251915550142',
      };

  const tabs: { id: FeeTab; label: string }[] = isParent
    ? [
        { id: 'accounts', label: `Children Fee Status (${mergedFeeAccounts.length})` },
        { id: 'record', label: `Payment Receipts (${filteredReceipts.length})` },
      ]
    : [
        { id: 'record', label: canEditFinance ? 'Collect & Receipts' : 'Receipts Ledger (Read-Only)' },
        { id: 'accounts', label: `Fee Accounts (${unpaidAccounts.length} Due)` },
        { id: 'closing', label: 'Daily Cashier Closing' },
        { id: 'reversals', label: `Reversal Log (${reversedReceipts.length})` },
      ];

  const safeTab: FeeTab = tabs.some((t) => t.id === activeTab) ? activeTab : tabs[0].id;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              {isParent ? 'Children Fee Status & Receipts' : 'Fee Collection & Accounts'}
            </h1>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
              {meta.badgeText}
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75">
            {canEditFinance
              ? 'Isolated ETB finance ledger · Reversal-only corrections (deletions disabled in Firestore rules).'
              : isParent
                ? 'Read-only view of your children’s tuition billing, balance due, and payment receipts.'
                : 'Admin Read-Only View — Finance Officer manages all fee edits, payments, reversals, and daily closings.'}
          </p>
        </div>

        {!isParent && (
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('closing')}
              className="h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-surface-container-low dark:hover:bg-inverse-surface text-sm font-medium flex items-center gap-2 transition-all whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">point_of_sale</span>
              <span>Daily Closing</span>
            </button>
            {canEditFinance && (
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
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="no-print flex items-center gap-2 border-b border-outline-variant dark:border-outline overflow-x-auto">
        {tabs.map((tab) => {
          const active = safeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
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

      {safeTab === 'record' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (8 cols) */}
          <div className="no-print lg:col-span-8 flex flex-col gap-6">
            {/* Record Fee Payment Form — Finance Only */}
            {canEditFinance && (
              <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col gap-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="font-display text-lg font-semibold">Record Fee Payment (ETB)</h2>
                  <span className="px-3 py-1 rounded-full bg-primary-fixed/50 text-on-primary-fixed-variant text-[11px] font-semibold font-mono">
                    Next Receipt: {nextReceiptPreview}
                  </span>
                </div>

                {/* Grade -> Section -> Name Search -> Student Selector */}
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-on-surface-variant mb-1">
                        1. Choose Grade *
                      </label>
                      <select
                        value={selectedGrade}
                        onChange={(e) => {
                          setSelectedGrade(e.target.value);
                          setSelectedSection('');
                          setSelectedStudentId('');
                        }}
                        className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
                      >
                        <option value="">Select Grade…</option>
                        {availableGrades.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-on-surface-variant mb-1">
                        2. Choose Section *
                      </label>
                      <select
                        value={selectedSection}
                        disabled={!selectedGrade}
                        onChange={(e) => {
                          setSelectedSection(e.target.value);
                          setSelectedStudentId('');
                        }}
                        className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm disabled:opacity-50"
                      >
                        <option value="">Select Section…</option>
                        {availableSections.map((sec) => (
                          <option key={sec} value={sec}>
                            Section {sec}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-on-surface-variant mb-1">
                        3. Search by Name
                      </label>
                      <input
                        type="text"
                        disabled={!hasGradeAndSection}
                        value={nameSearch}
                        onChange={(e) => setNameSearch(e.target.value)}
                        placeholder={hasGradeAndSection ? 'Type student name...' : 'Choose grade & section first'}
                        className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {!hasGradeAndSection ? (
                    <div className="p-3.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/70 text-xs text-on-surface-variant flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-primary">filter_alt</span>
                      <span>Choose Grade and Section first, then search by student name.</span>
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-primary dark:text-inverse-primary text-[20px]">
                          person_search
                        </span>
                        <select
                          value={selectedStudent?.id || ''}
                          onChange={(e) => {
                            setSelectedStudentId(e.target.value);
                            setPreviewReceiptNo(null);
                          }}
                          className="w-full h-11 pl-10 pr-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                        >
                          {scopedPickerStudents.length === 0 ? (
                            <option value="">No matching students in {targetGradeSection}</option>
                          ) : (
                            scopedPickerStudents.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} — {s.id} ({s.grade} - {s.section})
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                      {selectedFeeAccount && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant pt-1">
                          <span>
                            Status: <strong>{formatFeeStatus(selectedFeeAccount.feeStatus)}</strong> · Billed:{' '}
                            <strong>{selectedFeeAccount.totalBilledEtb.toLocaleString()} ETB</strong> · Paid:{' '}
                            <strong>{selectedFeeAccount.paidEtb.toLocaleString()} ETB</strong>
                          </span>
                          <span className="font-semibold text-primary dark:text-inverse-primary">
                            Remaining Balance:{' '}
                            {Math.max(0, selectedFeeAccount.totalBilledEtb - selectedFeeAccount.paidEtb).toLocaleString()}{' '}
                            ETB
                          </span>
                        </div>
                      )}
                    </>
                  )}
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
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-outline-variant/60 dark:border-outline flex-wrap">
                  <div className="text-xs font-semibold text-primary dark:text-inverse-primary">
                    Calculated Total: {totalCalculated.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={clearForm}
                      className="h-10 px-4 rounded-lg border border-outline-variant dark:border-outline text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low transition-all"
                    >
                      Clear Form
                    </button>
                    <button
                      type="button"
                      disabled={savingPayment || !selectedStudent}
                      onClick={() => void handleSavePayment()}
                      className="h-10 px-5 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium flex items-center gap-2 transition-all active:scale-95 disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[18px]">check_circle</span>
                      <span>{savingPayment ? 'Saving...' : 'Save & Issue Receipt'}</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Recent Receipts & Transactions Table */}
            <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">
                  {isParent ? 'Your Children’s Payment Receipts' : 'Recent Receipts & Transactions'}
                </h2>
                <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                  {filteredReceipts.length} receipts · {calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : '14 May 2025'}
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
                                Reversed (Locked)
                              </span>
                            ) : (
                              <div className="flex items-center justify-end gap-1.5">
                                {!isParent && (
                                  <>
                                    <a
                                      href={`tel:${rec.parentPhone.replace(/\s+/g, '')}`}
                                      title="Call Parent"
                                      className="px-2.5 py-1.5 rounded-lg border border-outline-variant dark:border-outline hover:bg-surface-container-low text-xs font-medium inline-flex items-center gap-1"
                                    >
                                      <span className="material-symbols-outlined text-[14px]">call</span>
                                      <span>Call</span>
                                    </a>
                                    <a
                                      href={`https://wa.me/${cleanDigits(rec.parentPhone)}?text=${encodeURIComponent(
                                        rec.status === 'Partial'
                                          ? `Reminder: ${rec.studentName} has a partial fee receipt ${rec.receiptNo} (${rec.totalPaidEtb.toLocaleString()} ETB paid).`
                                          : `Fatuga School Receipt ${rec.receiptNo} for ${rec.studentName} - Total Paid: ${rec.totalPaidEtb.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB`
                                      )}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`px-2.5 py-1.5 rounded-lg font-medium text-xs inline-flex items-center gap-1 transition-all whitespace-nowrap ${
                                        rec.status === 'Partial'
                                          ? 'bg-secondary-fixed text-on-secondary-fixed border border-outline-variant'
                                          : 'border border-primary text-primary dark:text-inverse-primary hover:bg-primary-fixed/40'
                                      }`}
                                    >
                                      <span className="material-symbols-outlined text-[14px]">chat</span>
                                      <span>WhatsApp</span>
                                    </a>
                                  </>
                                )}
                                {canEditFinance && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReverseTarget(rec);
                                      setReverseReason('Duplicate entry');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg border border-outline-variant dark:border-outline hover:border-error hover:text-error text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface transition-all"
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
              {!isParent && (
                <div className="no-print grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${previewData.phone.replace(/\s+/g, '')}`}
                    className="h-10 rounded-lg border border-outline-variant dark:border-outline text-on-surface dark:text-inverse-on-surface hover:bg-surface-container-low text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">call</span>
                    <span>Call Parent</span>
                  </a>
                  <a
                    href={`https://wa.me/${cleanDigits(previewData.phone)}?text=${encodeURIComponent(
                      `Fatuga School Receipt ${previewData.receiptNo} for ${previewData.studentName} - Total Paid: ${previewData.total.toLocaleString('en-US', { minimumFractionDigits: 2 })} ETB`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 rounded-lg border border-primary text-primary dark:text-inverse-primary hover:bg-primary-fixed/40 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">chat</span>
                    <span>WhatsApp</span>
                  </a>
                </div>
              )}
            </section>

            {/* Today's Cashier Closing Summary Card (Staff only) */}
            {!isParent && (
              <section className="no-print bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col gap-4 tabular-nums">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold">Live Collection Totals</h3>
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
            )}
          </div>
        </div>
      )}

      {safeTab === 'accounts' && (
        <div className="space-y-6">
          {/* Collection Percentage per Grade & Section */}
          {!isParent && (
            <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4 tabular-nums">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold">
                    Collection Percentage per Grade &amp; Section
                  </h2>
                  <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                    Click any Grade &amp; Section card below to filter and search its students.
                  </p>
                </div>
                <span className="text-xs font-semibold text-primary dark:text-inverse-primary">
                  {canEditFinance ? 'Finance Editable' : 'Admin Read-Only'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {gradeSectionStats.map((grp) => {
                  const isActive =
                    selectedGrade === grp.grade && selectedSection === grp.section;
                  return (
                    <button
                      key={grp.gradeSection}
                      type="button"
                      onClick={() => {
                        setSelectedGrade(grp.grade);
                        setSelectedSection(grp.section);
                        setSelectedStudentId('');
                      }}
                      className={`text-left p-4 rounded-xl border transition-all ${
                        isActive
                          ? 'border-primary bg-primary-fixed/25 dark:bg-primary-container/25'
                          : 'border-outline-variant dark:border-outline bg-surface-container-low/50 dark:bg-inverse-surface hover:border-primary/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm">{grp.gradeSection}</span>
                        <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-bold">
                          {grp.pct}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-surface-container dark:bg-on-background rounded-full mt-2.5 overflow-hidden">
                        <div
                          className="h-full bg-primary-container rounded-full"
                          style={{ width: `${grp.pct}%` }}
                        />
                      </div>
                      <div className="mt-2.5 text-[11px] text-on-surface-variant flex justify-between">
                        <span>{grp.count} students</span>
                        <span>Rem: {grp.remaining.toLocaleString()} ETB</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold">
                    {isParent ? 'Your Children’s Fee Accounts' : 'Student Fee Accounts (ETB)'}
                  </h2>
                  <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                    {isParent
                      ? 'Stored in isolated /feeAccounts collection.'
                      : 'Choose Grade and Section first, then search by student name. All students are never listed together.'}
                  </p>
                </div>
                <span className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                  {unpaidAccounts.length} campus accounts with remaining balance
                </span>
              </div>

              {!isParent && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={selectedGrade}
                    onChange={(e) => {
                      setSelectedGrade(e.target.value);
                      setSelectedSection('');
                      setSelectedStudentId('');
                    }}
                    className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    <option value="">1. Choose Grade…</option>
                    {availableGrades.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedSection}
                    disabled={!selectedGrade}
                    onChange={(e) => {
                      setSelectedSection(e.target.value);
                      setSelectedStudentId('');
                    }}
                    className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm disabled:opacity-50"
                  >
                    <option value="">2. Choose Section…</option>
                    {availableSections.map((sec) => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    disabled={!hasGradeAndSection}
                    value={nameSearch}
                    onChange={(e) => setNameSearch(e.target.value)}
                    placeholder={hasGradeAndSection ? '3. Search student by name...' : 'Choose grade & section first'}
                    className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm disabled:opacity-50"
                  />
                </div>
              )}
            </div>

            {!isParent && !hasGradeAndSection ? (
              <div className="p-10 text-center space-y-2">
                <span className="material-symbols-outlined text-3xl text-primary">manage_search</span>
                <p className="text-sm font-semibold">Select a Grade and Section above</p>
                <p className="text-xs text-on-surface-variant max-w-md mx-auto">
                  To protect clarity and speed, Finance never lists all students at once. Pick a Grade and Section (or click a card above), then search by student name.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Class &amp; Parent</th>
                      <th className="py-3 px-4 text-right">Billed (ETB)</th>
                      <th className="py-3 px-4 text-right">Amount Paid (ETB)</th>
                      <th className="py-3 px-4 text-right">Remaining Balance (ETB)</th>
                      <th className="py-3 px-4">Status</th>
                      {!isParent && <th className="py-3 px-4 text-right">Actions &amp; Outreach</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60 dark:divide-outline text-sm">
                    {scopedFeeAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={isParent ? 6 : 7} className="py-8 text-center text-sm text-on-surface-variant">
                          No students match "{nameSearch || targetGradeSection}".
                        </td>
                      </tr>
                    ) : (
                      scopedFeeAccounts.map((acc) => {
                        const due = Math.max(0, acc.totalBilledEtb - acc.paidEtb);
                        const label = formatFeeStatus(acc.feeStatus);
                        return (
                          <tr key={acc.studentId} className="hover:bg-surface-container-low/40 dark:hover:bg-inverse-surface/40">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold">{acc.studentName}</div>
                              <div className="font-mono text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                                {acc.studentId}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div>{acc.gradeSection}</div>
                              <div className="text-xs text-on-surface-variant">
                                {acc.parentName} · {acc.parentPhone}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-medium">
                              {acc.totalBilledEtb.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 text-right font-medium">
                              {acc.paidEtb.toLocaleString()}
                            </td>
                            <td className={`py-3.5 px-4 text-right font-bold ${due > 0 ? 'text-error' : 'text-primary dark:text-inverse-primary'}`}>
                              {due.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                                  acc.feeStatus === 'Paid'
                                    ? 'bg-primary-fixed text-on-primary-fixed'
                                    : acc.feeStatus === 'Partially Paid'
                                      ? 'bg-secondary-fixed text-on-secondary-fixed'
                                      : 'bg-error-container text-on-error-container'
                                }`}
                              >
                                {label}
                              </span>
                            </td>
                            {!isParent && (
                              <td className="py-3.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                  <a
                                    href={`tel:${acc.parentPhone.replace(/\s+/g, '')}`}
                                    className="px-2.5 py-1.5 rounded-lg border border-outline-variant dark:border-outline text-xs font-medium inline-flex items-center gap-1 hover:bg-surface-container-low"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">call</span>
                                    <span>Call</span>
                                  </a>
                                  <a
                                    href={`https://wa.me/${cleanDigits(acc.whatsappNumber)}?text=${encodeURIComponent(
                                      `Hello ${acc.parentName}, fee balance for ${acc.studentName} (${acc.studentId}) is ${due.toLocaleString()} ETB at Fatuga School.`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1.5 rounded-lg bg-secondary-container text-on-secondary-fixed text-xs font-semibold inline-flex items-center gap-1"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">chat</span>
                                    <span>WhatsApp</span>
                                  </a>
                                  {canEditFinance && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setBillingTarget(acc);
                                          setBillingAmount(acc.totalBilledEtb);
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg border border-outline-variant text-xs font-medium hover:bg-surface-container-low"
                                      >
                                        Edit Fee
                                      </button>
                                      {due > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const [g = '', sec = ''] = acc.gradeSection
                                              .split(' - ')
                                              .map((x) => x.trim());
                                            if (g) setSelectedGrade(g);
                                            if (sec) setSelectedSection(sec);
                                            setSelectedStudentId(acc.studentId);
                                            setAmount(due);
                                            setActiveTab('record');
                                          }}
                                          className="px-2.5 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-medium"
                                        >
                                          Collect
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {safeTab === 'closing' && !isParent && (
        <div className="space-y-6">
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-6 tabular-nums">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant dark:border-outline pb-4">
              <div>
                <h2 className="font-display text-xl font-semibold">Daily Cashier Closing Reconciliation</h2>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                  Officer: {userAccount?.displayName || 'Finance Officer'} ·{' '}
                  {calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : '14 May 2025'}
                </p>
              </div>
              {canEditFinance ? (
                <div className="flex items-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    disabled={savingClosing}
                    onClick={() => void handleSubmitClosing(false)}
                    className="px-4 py-2 rounded-lg border border-outline-variant dark:border-outline text-sm font-medium hover:bg-surface-container-low disabled:opacity-60"
                  >
                    {savingClosing ? 'Saving...' : 'Save Draft Closing'}
                  </button>
                  <button
                    type="button"
                    disabled={savingClosing}
                    onClick={() => void handleSubmitClosing(true)}
                    className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary disabled:opacity-60"
                  >
                    {savingClosing ? 'Locking...' : 'Submit & Lock Shift Closing'}
                  </button>
                </div>
              ) : (
                <span className="px-3 py-1.5 rounded-lg bg-surface-container-low text-xs font-semibold text-on-surface-variant">
                  Read-Only Audit View
                </span>
              )}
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

          {closings.length > 0 && (
            <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-outline-variant dark:border-outline">
                <h3 className="font-display text-base font-semibold">Saved Daily Closings (Firestore)</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse tabular-nums text-sm">
                  <thead>
                    <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant">
                      <th className="py-3 px-4">Closing ID</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Cash</th>
                      <th className="py-3 px-4 text-right">Telebirr</th>
                      <th className="py-3 px-4 text-right">Bank</th>
                      <th className="py-3 px-4 text-right">Grand Total</th>
                      <th className="py-3 px-4">Cashier &amp; Lock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {closings.map((cl) => (
                      <tr key={cl.id}>
                        <td className="py-3 px-4 font-mono text-xs font-semibold">{cl.id}</td>
                        <td className="py-3 px-4">
                          {calendar === 'Ethiopian' ? cl.dateEthiopian : cl.dateGregorian}
                        </td>
                        <td className="py-3 px-4 text-right">{cl.cashTotalEtb.toLocaleString()} ETB</td>
                        <td className="py-3 px-4 text-right">{cl.telebirrTotalEtb.toLocaleString()} ETB</td>
                        <td className="py-3 px-4 text-right">{cl.bankTotalEtb.toLocaleString()} ETB</td>
                        <td className="py-3 px-4 text-right font-bold text-primary dark:text-inverse-primary">
                          {cl.grandTotalEtb.toLocaleString()} ETB
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {cl.cashierName} ·{' '}
                          <span className={cl.locked ? 'text-primary font-semibold' : 'text-secondary font-semibold'}>
                            {cl.locked ? 'Locked' : 'Open'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {safeTab === 'reversals' && !isParent && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold">Receipt Reversal Audit Log</h2>
              <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                Finance deletions are blocked in Firestore rules; corrections create permanent reversal audit records.
              </p>
            </div>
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

      {/* Record Payment Quick Modal (Finance Only) */}
      {paymentModalOpen && canEditFinance && (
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
                  Next Receipt: {nextReceiptPreview}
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">1. Grade *</label>
                <select
                  value={selectedGrade}
                  onChange={(e) => {
                    setSelectedGrade(e.target.value);
                    setSelectedSection('');
                    setSelectedStudentId('');
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
                >
                  <option value="">Select Grade…</option>
                  {availableGrades.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">2. Section *</label>
                <select
                  value={selectedSection}
                  disabled={!selectedGrade}
                  onChange={(e) => {
                    setSelectedSection(e.target.value);
                    setSelectedStudentId('');
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm disabled:opacity-50"
                >
                  <option value="">Select Section…</option>
                  {availableSections.map((sec) => (
                    <option key={sec} value={sec}>
                      Section {sec}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">3. Search Name</label>
                <input
                  type="text"
                  disabled={!hasGradeAndSection}
                  value={nameSearch}
                  onChange={(e) => setNameSearch(e.target.value)}
                  placeholder="Student name..."
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm disabled:opacity-50"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">4. Student</label>
              <select
                disabled={!hasGradeAndSection}
                value={selectedStudent?.id || ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm disabled:opacity-50"
              >
                {!hasGradeAndSection ? (
                  <option value="">Choose Grade &amp; Section first…</option>
                ) : scopedPickerStudents.length === 0 ? (
                  <option value="">No matching students</option>
                ) : (
                  scopedPickerStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {s.id} ({s.grade} - {s.section})
                    </option>
                  ))
                )}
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
                disabled={savingPayment || !selectedStudent}
                onClick={() => void handleSavePayment()}
                className="h-10 px-5 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium flex items-center gap-2 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span>{savingPayment ? 'Saving...' : 'Save & Issue Receipt'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Student Fee Account Billing Modal (Finance Only) */}
      {billingTarget && canEditFinance && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4"
        >
          <form
            onSubmit={handleSaveBillingAccount}
            className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-semibold">Edit Student Fee Billing (ETB)</h3>
            <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
              {billingTarget.studentName} ({billingTarget.studentId}) · Paid to date:{' '}
              {billingTarget.paidEtb.toLocaleString()} ETB
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Total Billed Tuition &amp; Fees (ETB)</label>
              <input
                type="number"
                min={0}
                required
                value={billingAmount}
                onChange={(e) => setBillingAmount(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-semibold"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setBillingTarget(null)}
                className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBilling}
                className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary disabled:opacity-60"
              >
                {savingBilling ? 'Saving...' : 'Save Fee Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reverse Receipt Reason Modal (Finance Only) */}
      {reverseTarget && canEditFinance && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4"
        >
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-lg font-semibold">Reverse Receipt {reverseTarget.receiptNo}</h3>
            <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
              Provide an audit reason for reversing {reverseTarget.totalPaidEtb.toLocaleString()} ETB for{' '}
              {reverseTarget.studentName}. Reversals preserve the receipt audit trail without deletion.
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
                disabled={reversing}
                onClick={() => setReverseTarget(null)}
                className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reversing}
                onClick={async () => {
                  setReversing(true);
                  try {
                    await reverseReceipt(reverseTarget.receiptNo, reverseReason.trim() || 'Duplicate entry');
                    setReverseTarget(null);
                  } catch {
                    // toast handles error
                  } finally {
                    setReversing(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-error text-on-error text-sm font-medium disabled:opacity-60"
              >
                {reversing ? 'Reversing...' : 'Confirm Reversal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
