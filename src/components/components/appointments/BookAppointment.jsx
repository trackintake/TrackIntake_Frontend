import React, { useEffect, useState, useCallback, useMemo } from "react";
import { getAvailableSlots, bookAppointment, getAllNutritionists } from "../../../api/appointmentApi";
import SlotPicker from "./SlotPicker";
import { useAuth } from "../../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, Clock, User, ChevronRight, ChevronLeft, CalendarDays, Video, Users, Building2, X, MapPin, Sparkles, CheckCircle2, DollarSign, Award, ShieldCheck, FileText, Check, Star, Info, Package, Search, SlidersHorizontal, ArrowLeft, Stethoscope, RotateCcw } from "lucide-react";
import { payConsultationFee, verifyPayment } from "../../../api/subscriptionService";
import { getPublicNutritionistPackages, createPackageOrder } from "../../../api/nutritionistApi";
import { useSubscription } from "../../../hook/useSubscription";
import { toast } from "react-toastify";

// In-memory module cache to eliminate repeat network waterfalls
let allNutritionistsCache = null;

const CLINICAL_CONDITION_OPTIONS = [
  "Weight Management",
  "Diabetes / Blood Sugar",
  "PCOS / PCOD",
  "Thyroid Disorder",
  "Hypertension / High BP",
  "Fatty Liver / Cholesterol",
  "Renal / Kidney Health",
  "Gastrointestinal / Gut Health",
  "Sports Performance",
  "Post-Surgical / Clinical",
];

const formatLocalDate = (d) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getTodayStr = () => formatLocalDate(new Date());
const getTomorrowStr = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatLocalDate(d);
};

export const extractErrorMessage = (error, fallback = "Booking failed. Try again.") => {
  if (!error) return fallback;
  const data = error.response?.data || error.data || error;
  if (typeof data === "string") return data;
  if (Array.isArray(data)) {
    return typeof data[0] === "string" ? data[0] : extractErrorMessage(data[0], fallback);
  }
  if (typeof data === "object") {
    if (data.detail && typeof data.detail === "string") return data.detail;
    if (data.message && typeof data.message === "string") return data.message;
    if (data.error && typeof data.error === "string") return data.error;
    if (data.non_field_errors) {
      return Array.isArray(data.non_field_errors)
        ? data.non_field_errors[0]
        : String(data.non_field_errors);
    }
    const firstVal = Object.values(data)[0];
    if (firstVal) {
      if (typeof firstVal === "string") return firstVal;
      if (Array.isArray(firstVal) && typeof firstVal[0] === "string") return firstVal[0];
      if (typeof firstVal === "object") return extractErrorMessage(firstVal, fallback);
    }
  }
  return error.message || fallback;
};

const BookAppointment = ({ onBooked }) => {
  const { user } = useAuth();
  const { subscription } = useSubscription();
  const hasFreeConsultAvailable = Boolean(
    subscription?.has_plan &&
    subscription?.is_active &&
    subscription?.plan?.appointment_allowed &&
    (Math.max(subscription?.plan?.inhouse_consults || 0, subscription?.plan?.expert_consults || 0) === 0 ||
      Math.max(subscription?.remaining_inhouse ?? 0, subscription?.remaining_expert ?? 0) > 0)
  );

  const [appointmentCategory, setAppointmentCategory] = useState("EXPERT"); // IN_HOUSE | EXPERT (internal API only)
  const [appointmentType, setAppointmentType] = useState("VIRTUAL"); // VIRTUAL | IN_PERSON

  const [nutritionists, setNutritionists] = useState(() => allNutritionistsCache || []);
  const [fetchingDirectory, setFetchingDirectory] = useState(!allNutritionistsCache);
  const [selectedNutritionist, setSelectedNutritionist] = useState(null);
  const [expertId, setExpertId] = useState("");
  const [nutritionistId, setNutritionistId] = useState(null);
  const [nutritionistInfo, setNutritionistInfo] = useState(null);

  // Directory Search & Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [conditionFilter, setConditionFilter] = useState("ALL");
  const [experienceFilter, setExperienceFilter] = useState("0");
  const [modeFilter, setModeFilter] = useState("ALL"); // ALL | VIRTUAL | IN_PERSON
  const [sortBy, setSortBy] = useState("RECOMMENDED"); // RECOMMENDED | EXP_DESC | PRICE_ASC | PRICE_DESC

  const [date, setDate] = useState(getTodayStr());
  const [slots, setSlots] = useState([]);
  const [allUpcomingSlots, setAllUpcomingSlots] = useState([]);

  const [loading, setLoading] = useState(false);
  const [fetchingSlots, setFetchingSlots] = useState(false);
  const [showConsultPayment, setShowConsultPayment] = useState(false);
  const [consultType, setConsultType] = useState(null);
  const [pendingSlotId, setPendingSlotId] = useState(null);
  const [consultPaymentDetails, setConsultPaymentDetails] = useState(null);

  // Variable Case Submission Modal State (Two-step flow for variable slots)
  const [showCaseModal, setShowCaseModal] = useState(false);
  const [caseSlot, setCaseSlot] = useState(null);
  const [caseSummary, setCaseSummary] = useState("");
  const [caseConditions, setCaseConditions] = useState([]);
  const [submittingCase, setSubmittingCase] = useState(false);

  // Instant Confirmation Modal State (Captures reason & details seamlessly)
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmSlot, setConfirmSlot] = useState(null);
  const [bookingReason, setBookingReason] = useState("");
  const [bookingConditions, setBookingConditions] = useState([]);
  const [confirmingBooking, setConfirmingBooking] = useState(false);

  // Helper to load ALL upcoming slots for calendar + filter by selected date
  const loadSlotsFor = useCallback(async (nutriId, targetDate, targetType) => {
    if (!nutriId) return;

    setFetchingSlots(true);
    try {
      const res = await getAvailableSlots(nutriId, null, targetType);
      let raw = Array.isArray(res.data)
        ? res.data
        : res.data?.results || [];

      const todayStr = getTodayStr();
      const nowStr = new Date().toTimeString().slice(0, 5);
      const validUpcoming = raw.filter((s) => {
        if (!s.date) return false;
        if (s.date > todayStr) return true;
        if (s.date === todayStr) return s.start_time > nowStr;
        return false;
      });

      setAllUpcomingSlots(validUpcoming);

      const effectiveDate = targetDate || todayStr;
      setSlots(validUpcoming.filter((s) => s.date === effectiveDate));
    } catch {
      setAllUpcomingSlots([]);
      setSlots([]);
      toast.error("Could not load slots for this selection.");
    } finally {
      setFetchingSlots(false);
    }
  }, []);

  // Fetch unified nutritionists directory (both In-House and Specialists)
  useEffect(() => {
    if (!user) return;
    if (allNutritionistsCache) {
      setNutritionists(allNutritionistsCache);
      setFetchingDirectory(false);
      return;
    }
    setFetchingDirectory(true);
    getAllNutritionists()
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        allNutritionistsCache = list;
        setNutritionists(list);
      })
      .catch(() => {
        setNutritionists([]);
      })
      .finally(() => {
        setFetchingDirectory(false);
      });
  }, [user]);

  // Distinct condition/specialization options for filter dropdown
  const conditionOptions = useMemo(() => {
    const set = new Set();
    nutritionists.forEach((n) => {
      if (Array.isArray(n.specializations)) {
        n.specializations.forEach((s) => {
          if (s && String(s).trim()) set.add(String(s).trim());
        });
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [nutritionists]);

  // Filtered & sorted nutritionist cards
  const filteredNutritionists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minExp = Number(experienceFilter) || 0;

    return nutritionists
      .filter((n) => {
        if (q) {
          const hay = [
            n.name,
            n.professional_title,
            n.qualification,
            n.city,
            n.state,
            n.professional_bio,
            ...(Array.isArray(n.specializations) ? n.specializations : []),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (conditionFilter !== "ALL") {
          const specs = Array.isArray(n.specializations)
            ? n.specializations.map((s) => String(s).toLowerCase())
            : [];
          if (!specs.some((s) => s.includes(conditionFilter.toLowerCase()))) return false;
        }
        if (minExp > 0 && Number(n.years_of_experience || 0) < minExp) {
          return false;
        }
        if (modeFilter === "VIRTUAL" && n.is_online_available === false) return false;
        if (modeFilter === "IN_PERSON" && !n.is_offline_available) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "EXP_DESC") {
          return Number(b.years_of_experience || 0) - Number(a.years_of_experience || 0);
        }
        if (sortBy === "PRICE_ASC") {
          return Number(a.online_price || 0) - Number(b.online_price || 0);
        }
        if (sortBy === "PRICE_DESC") {
          return Number(b.online_price || 0) - Number(a.online_price || 0);
        }
        // RECOMMENDED: slots available first, then experience
        const slotDiff = (Number(b.upcoming_slots_count || 0) > 0 ? 1 : 0) - (Number(a.upcoming_slots_count || 0) > 0 ? 1 : 0);
        if (slotDiff !== 0) return slotDiff;
        return Number(b.years_of_experience || 0) - Number(a.years_of_experience || 0);
      });
  }, [nutritionists, searchQuery, conditionFilter, experienceFilter, modeFilter, sortBy]);

  const handleOpenNutritionist = (nutri) => {
    const internalCat = nutri.nutritionist_type === "inhouse" ? "IN_HOUSE" : "EXPERT";
    const initialMode = nutri.is_online_available !== false ? "VIRTUAL" : "IN_PERSON";
    const todayStr = getTodayStr();
    setSelectedNutritionist(nutri);
    setAppointmentCategory(internalCat);
    setAppointmentType(initialMode);
    setExpertId(internalCat === "EXPERT" ? nutri.id : "");
    setNutritionistId(nutri.id);
    setNutritionistInfo(nutri);
    setDate(todayStr);
    setSlots([]);
    setAllUpcomingSlots([]);
    loadSlotsFor(nutri.id, todayStr, initialMode);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBackToDirectory = () => {
    setSelectedNutritionist(null);
    setNutritionistId(null);
    setNutritionistInfo(null);
    setExpertId("");
    setSlots([]);
    setAllUpcomingSlots([]);
  };

  const handleTypeChange = (type) => {
    setAppointmentType(type);
    if (nutritionistId) {
      loadSlotsFor(nutritionistId, date, type);
    }
  };

  const handleDateChange = (newDate) => {
    setDate(newDate);
    setSlots(allUpcomingSlots.filter((s) => s.date === newDate));
  };

  // Re-fetch slots for current selection
  const fetchSlots = () => loadSlotsFor(nutritionistId, date, appointmentType);

  const toggleCaseCondition = (cond) => {
    setCaseConditions((prev) =>
      prev.includes(cond) ? prev.filter((c) => c !== cond) : [...prev, cond]
    );
  };

  const handleCaseSubmit = async (e) => {
    e?.preventDefault();
    if (!caseSummary.trim()) {
      toast.warn("Please briefly describe your primary health concern or goal.");
      return;
    }
    if (!caseSlot) return;

    setSubmittingCase(true);
    try {
      const resolvedAppointmentType = (caseSlot.slot_type && caseSlot.slot_type !== "BOTH")
        ? caseSlot.slot_type
        : appointmentType;

      await bookAppointment({
        slot_id: caseSlot.id,
        appointment_category: "EXPERT",
        appointment_type: resolvedAppointmentType,
        expert_id: expertId,
        patient_case_summary: caseSummary.trim(),
        patient_medical_conditions: caseConditions,
      });

      const expertName = nutritionistInfo?.name || "The Specialist";
      toast.success(`🎉 Case submitted! ${expertName} will review your details and set the consultation fee. You'll be notified when your quote is ready.`);
      setShowCaseModal(false);
      setCaseSummary("");
      setCaseConditions([]);
      setCaseSlot(null);
      await fetchSlots();
      window.dispatchEvent(new Event("subscription_updated"));
      onBooked?.();
    } catch (err) {
      const msg = extractErrorMessage(err, "Failed to submit case request. Please try again.");
      toast.error(msg);
    } finally {
      setSubmittingCase(false);
    }
  };

  const toggleBookingCondition = (cond) => {
    setBookingConditions((prev) =>
      prev.includes(cond) ? prev.filter((c) => c !== cond) : [...prev, cond]
    );
  };

  // -------------------------------
  // Book appointment handler (Opens Reason & Details confirmation modal for In-House & Fixed slots)
  // -------------------------------
  const handleBook = (slotId) => {
    const activeSlot = slots.find((s) => s.id === slotId);
    if (!activeSlot) return;

    // If this is a variable slot on an Expert, open the 2-step Case Intake Modal
    if (activeSlot.pricing_mode === "VARIABLE" && appointmentCategory === "EXPERT") {
      setCaseSlot(activeSlot);
      setShowCaseModal(true);
      return;
    }

    // For In-House consultation and Fixed slots, open the Instant Booking Confirmation Modal with Reason & Details
    setConfirmSlot(activeSlot);
    setBookingReason("");
    setBookingConditions([]);
    setShowConfirmModal(true);
  };

  // -------------------------------
  // Instant Confirmation with Consultation Reason & Health Details
  // -------------------------------
  const handleConfirmBooking = async (e) => {
    e?.preventDefault();
    if (!confirmSlot) return;

    try {
      setConfirmingBooking(true);
      setPendingSlotId(confirmSlot.id);

      const resolvedAppointmentType = (confirmSlot.slot_type && confirmSlot.slot_type !== "BOTH")
        ? confirmSlot.slot_type
        : appointmentType;

      await bookAppointment({
        slot_id: confirmSlot.id,
        appointment_category: appointmentCategory,
        appointment_type: resolvedAppointmentType,
        expert_id: appointmentCategory === "EXPERT" ? expertId : null,
        patient_case_summary: bookingReason.trim(),
        patient_medical_conditions: bookingConditions,
      });

      const nutriTitle = nutritionistInfo?.nutritionist_name || nutritionistInfo?.name || "your nutritionist";
      toast.success(`🎉 Appointment booked and confirmed with ${nutriTitle}!`);
      setShowConfirmModal(false);
      setConfirmSlot(null);
      setBookingReason("");
      setBookingConditions([]);
      await fetchSlots();
      window.dispatchEvent(new Event("subscription_updated"));
      onBooked?.();

    } catch (error) {
      const errData = error.response?.data;

      if (errData?.consultation_required) {
        setShowConfirmModal(false);
        const resolvedPrice = errData.price ?? (appointmentType === "IN_PERSON" ? confirmSlot?.offline_price : confirmSlot?.online_price) ?? 0;

        setConsultPaymentDetails({
          consultType: errData.consult_type || (appointmentCategory === "EXPERT" ? "expert" : "inhouse"),
          price: resolvedPrice,
          appointmentType: errData.appointment_type || appointmentType,
          slotId: confirmSlot.id,
          nutritionistName: nutritionistInfo?.nutritionist_name || nutritionistInfo?.name || "Assigned Nutritionist",
          message: errData.message,
          reason: bookingReason,
          conditions: bookingConditions,
        });
        setConsultType(errData.consult_type);
        setShowConsultPayment(true);
      } else {
        const friendlyError = extractErrorMessage(error, "Booking failed. Try again.");
        toast.error(friendlyError);
      }
    } finally {
      setConfirmingBooking(false);
      setPendingSlotId(null);
    }
  };

  const handleConsultPayment = async () => {
    try {
      setLoading(true);
      const orderData = await payConsultationFee({
        consultType: consultPaymentDetails?.consultType || consultType || "inhouse",
        slotId: consultPaymentDetails?.slotId || pendingSlotId,
        price: consultPaymentDetails?.price,
        appointmentType: consultPaymentDetails?.appointmentType || appointmentType,
      });

      if (!window.Razorpay) {
        toast.error("Payment gateway is loading. Please try again in a moment.");
        setLoading(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.key,
        amount: orderData.amount,
        order_id: orderData.order_id,
        name: "TrackIntake",
        description: `${appointmentType === "IN_PERSON" ? "In-Clinic" : "Virtual"} Consultation Fee (₹${(orderData.amount / 100).toFixed(0)})`,
        handler: async (response) => {
          try {
            setLoading(true);
            await verifyPayment(response);

            // Complete slot booking
            const bookingSlotId = pendingSlotId || consultPaymentDetails?.slotId;
            const activeSlot = slots.find((s) => s.id === bookingSlotId);
            const resolvedBookingType = (activeSlot?.slot_type && activeSlot.slot_type !== "BOTH")
              ? activeSlot.slot_type
              : (consultPaymentDetails?.appointmentType || appointmentType);

            await bookAppointment({
              slot_id: bookingSlotId,
              appointment_category: appointmentCategory,
              appointment_type: resolvedBookingType,
              expert_id: appointmentCategory === "EXPERT" ? expertId : null,
              patient_case_summary: consultPaymentDetails?.reason || "",
              patient_medical_conditions: consultPaymentDetails?.conditions || [],
            });

            toast.success("Payment successful! Appointment confirmed.");
            setShowConsultPayment(false);
            setPendingSlotId(null);
            setConsultPaymentDetails(null);
            await fetchSlots();
            onBooked?.();
          } catch (err) {
            console.error("Post-payment booking error:", err);
            const msg = extractErrorMessage(err, "Payment verified, but booking failed. Please refresh or contact support.");
            toast.error(msg);
          } finally {
            setLoading(false);
            setPendingSlotId(null);
          }
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
            setPendingSlotId(null);
          }
        },
        theme: { color: "#2563eb" }
      });

      rzp.on("payment.failed", (res) => {
        toast.error(res.error?.description || "Payment failed. Please try again.");
        setLoading(false);
        setPendingSlotId(null);
      });

      rzp.open();

    } catch (err) {
      console.error("Consultation fee order creation failed:", err);
      const msg = extractErrorMessage(err, "Could not initialize consultation payment. Please try again.");
      toast.error(msg);
      setLoading(false);
      setPendingSlotId(null);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto">
      {/* Variable Case Submission Modal */}
      {showCaseModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 font-[var(--font-secondary)]">
          <div className="bg-white text-black rounded-3xl p-6 max-w-lg w-full shadow-2xl border-2 border-neutral-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-orange-50 border border-orange-200 text-[#F26722] shrink-0">
                  <Sparkles size={20} className="text-[#F26722]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-black font-[var(--font-primary)]">
                    Case Details & Appointment Request
                  </h2>
                  <p className="text-xs text-neutral-600 font-medium">
                    Step 1 of 2: Submit case for practitioner fee quote
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowCaseModal(false);
                  setCaseSlot(null);
                }}
                className="p-1.5 rounded-full hover:bg-neutral-100 text-neutral-500 hover:text-black transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-orange-50/70 border-2 border-orange-200 text-xs text-black mb-4 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F26722] text-white flex items-center justify-center font-black text-sm shrink-0 overflow-hidden shadow-xs">
                    {nutritionistInfo?.profile_photo ? (
                      <img src={nutritionistInfo.profile_photo} alt={nutritionistInfo.name} className="w-full h-full object-cover" />
                    ) : (
                      (nutritionistInfo?.name || "S").charAt(0).toUpperCase()
                    )}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-black text-sm">
                      Dr. {nutritionistInfo?.name || "Specialist Nutritionist"}
                    </h3>
                    <p className="text-xs text-[#F26722] font-semibold">
                      {nutritionistInfo?.professional_title || "Clinical Specialist"} {nutritionistInfo?.qualification ? `• ${nutritionistInfo.qualification}` : ""}
                    </p>
                  </div>
                </div>
                {nutritionistInfo && (
                  <button
                    type="button"
                    onClick={() => setProfileModalNutri(nutritionistInfo)}
                    className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-bold border border-neutral-300 hover:border-[#F26722] hover:text-[#F26722] hover:bg-white transition-all cursor-pointer shrink-0 shadow-xs"
                  >
                    View Profile
                  </button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-neutral-700 pt-2 border-t border-orange-200 font-medium">
                <strong className="text-black">Variable Case-Based Slot:</strong> Dr. {nutritionistInfo?.name || "Specialist"} reviews your medical background and health concerns first, then sets an exact tailored consultation fee. You will review and pay the quoted fee before the session is confirmed.
              </p>
            </div>

            <form onSubmit={handleCaseSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  Selected Slot Timing
                </label>
                <div className="flex items-center gap-2 p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black font-semibold">
                  <Calendar size={14} className="text-[#F26722]" />
                  <span>{date}</span>
                  <span className="text-neutral-300">|</span>
                  <Clock size={14} className="text-[#F26722]" />
                  <span>{caseSlot?.start_time} – {caseSlot?.end_time}</span>
                  <span className="text-neutral-300">|</span>
                  <span>{appointmentType === "IN_PERSON" ? "In-Clinic Visit" : "Virtual Zoom"}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  Primary Health Concern / Consultation Goal <span className="text-[#F26722] font-bold">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe your current symptoms, dietary habits, or health goals..."
                  value={caseSummary}
                  onChange={(e) => setCaseSummary(e.target.value)}
                  className="w-full p-3 rounded-xl bg-white border border-neutral-300 text-xs sm:text-sm text-black placeholder-neutral-400 outline-none focus:border-[#F26722] focus:ring-1 focus:ring-[#F26722] transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  Diagnosed Medical Conditions <span className="text-xs text-neutral-500 font-normal">(Select all that apply)</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CLINICAL_CONDITION_OPTIONS.map((cond) => {
                    const isSel = caseConditions.includes(cond);
                    return (
                      <button
                        type="button"
                        key={cond}
                        onClick={() => toggleCaseCondition(cond)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${isSel
                            ? "bg-[#F26722] text-white border-[#F26722] shadow-xs"
                            : "bg-white text-black border-neutral-200 hover:border-neutral-400 hover:bg-neutral-50"
                          }`}
                      >
                        {cond}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowCaseModal(false);
                    setCaseSlot(null);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:text-black hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCase}
                  className="px-5 py-2.5 rounded-xl bg-[#F26722] hover:bg-[#d95616] text-white text-xs font-black transition shadow-md disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {submittingCase ? (
                    "Submitting..."
                  ) : (
                    <>
                      <span>Submit Case for Review</span>
                      <ChevronRight size={15} />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-House & Fixed Slot Instant Confirmation Modal with Reason & Details */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 font-[var(--font-secondary)]">
          <div className="bg-white text-black rounded-3xl p-6 max-w-lg w-full shadow-2xl border-2 border-neutral-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-orange-50 border border-orange-200 text-[#F26722] shrink-0">
                  <CalendarDays size={20} className="text-[#F26722]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-black font-[var(--font-primary)]">
                    {appointmentCategory === "IN_HOUSE" ? "Confirm In-House Consultation" : "Confirm Appointment Booking"}
                  </h2>
                  <p className="text-xs text-neutral-600 font-medium">
                    {appointmentCategory === "IN_HOUSE" ? "Instant confirmation with your dedicated wellness practitioner" : "Review details and confirm appointment"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowConfirmModal(false);
                  setConfirmSlot(null);
                }}
                className="p-1.5 rounded-full hover:bg-neutral-100 text-neutral-500 hover:text-black transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Practitioner Summary Banner */}
            <div className="p-3.5 rounded-2xl border-2 border-orange-200 bg-orange-50/70 text-black text-xs mb-4 flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-white text-sm shrink-0 overflow-hidden bg-[#F26722] shadow-xs">
                  {nutritionistInfo?.profile_photo ? (
                    <img src={nutritionistInfo.profile_photo} alt={nutritionistInfo.nutritionist_name || nutritionistInfo.name} className="w-full h-full object-cover" />
                  ) : (
                    (nutritionistInfo?.nutritionist_name || nutritionistInfo?.name || "N").charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <h4 className="font-extrabold text-black text-sm">
                    {nutritionistInfo?.nutritionist_name || nutritionistInfo?.name || "Assigned Nutritionist"}
                  </h4>
                  <p className="text-xs text-neutral-600 font-semibold">
                    {nutritionistInfo?.professional_title || "Clinical Nutritionist"}
                  </p>
                </div>
              </div>

              {nutritionistInfo && (
                <button
                  type="button"
                  onClick={() => setProfileModalNutri(nutritionistInfo)}
                  className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-bold border border-neutral-300 hover:border-[#F26722] hover:text-[#F26722] hover:bg-white transition-all cursor-pointer shrink-0 shadow-xs"
                >
                  View Profile
                </button>
              )}
            </div>

            <form onSubmit={handleConfirmBooking} className="space-y-4">
              {/* Scheduled Timing & Mode */}
              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  Session Date & Time
                </label>
                <div className="flex items-center gap-2 p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-black font-semibold">
                  <Calendar size={14} className="text-[#F26722]" />
                  <span>{date}</span>
                  <span className="text-neutral-300">|</span>
                  <Clock size={14} className="text-[#F26722]" />
                  <span>{confirmSlot?.start_time} – {confirmSlot?.end_time}</span>
                  <span className="text-neutral-300">|</span>
                  <span>{appointmentType === "IN_PERSON" ? "In-Clinic Visit" : "Virtual Zoom"}</span>
                </div>
              </div>

              {/* Consultation Fee Status */}
              <div className="p-3.5 rounded-xl bg-orange-50/50 border border-orange-200 flex items-center justify-between text-xs">
                <span className="text-neutral-700 font-bold">Consultation Rate:</span>
                {hasFreeConsultAvailable ? (
                  <span className="font-black text-sm text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 shadow-xs">
                    Free with Plan
                  </span>
                ) : (
                  <span className="font-black text-sm text-[#F26722] bg-white px-2.5 py-1 rounded-lg border border-orange-200 shadow-xs">
                    ₹{appointmentType === "IN_PERSON"
                      ? (confirmSlot?.offline_price ?? confirmSlot?.price ?? nutritionistInfo?.offline_price ?? 0)
                      : (confirmSlot?.online_price ?? confirmSlot?.price ?? nutritionistInfo?.online_price ?? 0)}
                  </span>
                )}
              </div>

              {/* Reason for Consultation */}
              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  Reason for Consultation / Health Notes <span className="text-xs text-neutral-500 font-normal">(Optional context for your coach)</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Share your current questions, dietary concerns, or what you would like to discuss..."
                  value={bookingReason}
                  onChange={(e) => setBookingReason(e.target.value)}
                  className="w-full p-3 rounded-xl bg-white border border-neutral-300 text-xs sm:text-sm text-black placeholder-neutral-400 outline-none focus:border-[#F26722] focus:ring-1 focus:ring-[#F26722] transition-colors"
                />
              </div>

              {/* Health Focus Area Chips */}
              <div>
                <label className="block text-xs font-bold text-black mb-1.5">
                  Primary Focus Areas <span className="text-xs text-neutral-500 font-normal">(Select all that apply)</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CLINICAL_CONDITION_OPTIONS.map((cond) => {
                    const isSel = bookingConditions.includes(cond);
                    return (
                      <button
                        type="button"
                        key={cond}
                        onClick={() => toggleBookingCondition(cond)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${isSel
                            ? "bg-[#F26722] text-white border-[#F26722] shadow-xs"
                            : "bg-white text-black border-neutral-200 hover:border-neutral-400 hover:bg-neutral-50"
                          }`}
                      >
                        {cond}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowConfirmModal(false);
                    setConfirmSlot(null);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:text-black hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={confirmingBooking}
                  className="px-6 py-2.5 rounded-xl text-white text-xs font-black transition shadow-md disabled:opacity-50 cursor-pointer flex items-center gap-1.5 bg-[#F26722] hover:bg-[#d95616] active:scale-95"
                >
                  {confirmingBooking ? (
                    "Confirming Booking..."
                  ) : (
                    <>
                      <span>Confirm Booking</span>
                      <CheckCircle2 size={15} />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Consultation Payment Popup */}
      {showConsultPayment && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--color-bg-surface)] rounded-3xl p-6 max-w-md w-full shadow-2xl border-2 border-[var(--color-border-default)]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                  <DollarSign size={20} />
                </div>
                <h2 className="text-lg font-black text-[var(--color-text-strong)] font-[var(--font-primary)]">
                  Consultation Fee Required
                </h2>
              </div>
              <button
                onClick={() => setShowConsultPayment(false)}
                className="p-1.5 rounded-full hover:bg-[var(--color-bg-surface-alt)] text-[var(--color-text-muted)] hover:text-[var(--color-text-strong)] transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-[var(--color-text-muted)] text-xs mb-4">
              Your plan consultation quota has been utilized or this specialist requires an upfront booking fee.
            </p>

            {/* Price Breakdown Card */}
            <div className="p-4 rounded-2xl bg-[var(--color-bg-surface-alt)] border border-[var(--color-border-default)] space-y-3 mb-5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--color-text-muted)]">Nutritionist</span>
                <span className="font-bold text-[var(--color-text-strong)]">
                  {consultPaymentDetails?.nutritionistName || "Nutritionist"}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--color-text-muted)]">Session Type</span>
                <span className="font-bold text-[var(--color-text-strong)] inline-flex items-center gap-1">
                  {consultPaymentDetails?.appointmentType === "IN_PERSON" ? (
                    <>
                      <Building2 size={13} className="text-emerald-600" /> In-Clinic Visit
                    </>
                  ) : (
                    <>
                      <Video size={13} className="text-blue-600" /> Virtual Zoom Meeting
                    </>
                  )}
                </span>
              </div>

              <div className="pt-2 border-t border-[var(--color-border-default)] flex items-center justify-between">
                <span className="font-extrabold text-sm text-[var(--color-text-strong)]">Total Fee</span>
                <span className="font-black text-lg text-[var(--color-primary)]">
                  ₹{consultPaymentDetails?.price || 0}
                </span>
              </div>
            </div>

            <button
              onClick={handleConsultPayment}
              disabled={loading}
              className="w-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white py-3.5 rounded-2xl font-black text-sm transition shadow-md hover:shadow-lg cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                "Processing..."
              ) : (
                <>
                  <span>Pay ₹{consultPaymentDetails?.price || 0} & Confirm Booking</span>
                  <ChevronRight size={16} />
                </>
              )}
            </button>

            <button
              onClick={() => setShowConsultPayment(false)}
              className="w-full mt-2 text-[var(--color-text-muted)] text-xs font-semibold py-2 hover:text-[var(--color-text-strong)] cursor-pointer text-center"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Main Content: Either Unified Directory Cards OR Complete Nutritionist Detail + Calendar Booking */}
      <div className="w-full">
        {!selectedNutritionist ? (
          <NutritionistDirectory
            nutritionists={filteredNutritionists}
            totalCount={nutritionists.length}
            loading={fetchingDirectory}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            conditionFilter={conditionFilter}
            setConditionFilter={setConditionFilter}
            conditionOptions={conditionOptions}
            experienceFilter={experienceFilter}
            setExperienceFilter={setExperienceFilter}
            modeFilter={modeFilter}
            setModeFilter={setModeFilter}
            sortBy={sortBy}
            setSortBy={setSortBy}
            hasFreeConsultAvailable={hasFreeConsultAvailable}
            onSelectNutritionist={handleOpenNutritionist}
          />
        ) : (
          <NutritionistDetailBooking
            nutritionist={selectedNutritionist}
            onBack={handleBackToDirectory}
            appointmentType={appointmentType}
            setAppointmentType={handleTypeChange}
            date={date}
            setDate={handleDateChange}
            allUpcomingSlots={allUpcomingSlots}
            fetchingSlots={fetchingSlots}
            slots={slots}
            handleBook={handleBook}
            loading={loading}
            pendingSlotId={pendingSlotId}
            hasFreeConsultAvailable={hasFreeConsultAvailable}
          />
        )}
      </div>
    </div>
  );
};

// ===============================
// Unified Nutritionist Directory (Cards & Filters)
// ===============================
const NutritionistDirectory = ({
  nutritionists,
  totalCount,
  loading,
  searchQuery,
  setSearchQuery,
  conditionFilter,
  setConditionFilter,
  conditionOptions,
  experienceFilter,
  setExperienceFilter,
  modeFilter,
  setModeFilter,
  sortBy,
  setSortBy,
  hasFreeConsultAvailable,
  onSelectNutritionist,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 9;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, conditionFilter, experienceFilter, modeFilter, sortBy, nutritionists.length]);

  const totalPages = Math.max(1, Math.ceil(nutritionists.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedNutritionists = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return nutritionists.slice(start, start + pageSize);
  }, [nutritionists, safePage]);

  const handlePageChange = (nextPage) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    conditionFilter !== "ALL" ||
    experienceFilter !== "0" ||
    modeFilter !== "ALL" ||
    sortBy !== "RECOMMENDED";

  const resetFilters = () => {
    setSearchQuery("");
    setConditionFilter("ALL");
    setExperienceFilter("0");
    setModeFilter("ALL");
    setSortBy("RECOMMENDED");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Search & Filters Card */}
      <div className="bg-white rounded-3xl border border-neutral-200/90 p-5 sm:p-7 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500 to-[#F26722] text-white flex items-center justify-center shadow-sm shrink-0">
              <Stethoscope size={22} />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-neutral-900 font-[var(--font-primary)] tracking-tight">
                Find Your Clinical Nutritionist
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 font-medium">
                Showing <span className="font-bold text-neutral-800">{nutritionists.length}</span> of {totalCount} verified practitioners — filter by condition, experience, or consultation mode.
              </p>
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition cursor-pointer"
            >
              <RotateCcw size={13} /> Reset Filters
            </button>
          )}
        </div>

        {/* Filter Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="relative lg:col-span-5">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, disease, qualification, city..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50/70 text-xs sm:text-sm text-neutral-900 placeholder:text-neutral-400 font-medium focus:bg-white focus:border-[#F26722] focus:ring-2 focus:ring-[#F26722]/15 focus:outline-none transition"
            />
          </div>

          {/* Condition / Disease Filter */}
          <div className="lg:col-span-3">
            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50/70 text-xs sm:text-sm text-neutral-800 font-semibold focus:bg-white focus:border-[#F26722] focus:outline-none cursor-pointer transition"
            >
              <option value="ALL">All Conditions &amp; Specialties</option>
              {conditionOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Experience Filter */}
          <div className="lg:col-span-2">
            <select
              value={experienceFilter}
              onChange={(e) => setExperienceFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50/70 text-xs sm:text-sm text-neutral-800 font-semibold focus:bg-white focus:border-[#F26722] focus:outline-none cursor-pointer transition"
            >
              <option value="0">Any Experience</option>
              <option value="1">1+ Years</option>
              <option value="3">3+ Years</option>
              <option value="5">5+ Years</option>
              <option value="10">10+ Years</option>
            </select>
          </div>

          {/* Sort By */}
          <div className="lg:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50/70 text-xs sm:text-sm text-neutral-800 font-semibold focus:bg-white focus:border-[#F26722] focus:outline-none cursor-pointer transition"
            >
              <option value="RECOMMENDED">Recommended</option>
              <option value="EXP_DESC">Most Experienced</option>
              <option value="PRICE_ASC">Fee: Low to High</option>
              <option value="PRICE_DESC">Fee: High to Low</option>
            </select>
          </div>
        </div>

        {/* Mode Quick Chips + Popular Conditions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-neutral-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mr-1 flex items-center gap-1">
              <SlidersHorizontal size={12} /> Mode:
            </span>
            {[
              { key: "ALL", label: "All Modes" },
              { key: "VIRTUAL", label: "Online Zoom" },
              { key: "IN_PERSON", label: "In-Clinic" },
            ].map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setModeFilter(m.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${modeFilter === m.key
                    ? "bg-[#F26722] text-white shadow-xs"
                    : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                  }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {conditionOptions.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
              {conditionOptions.slice(0, 5).map((cond) => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => setConditionFilter(conditionFilter === cond ? "ALL" : cond)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition cursor-pointer border ${conditionFilter === cond
                      ? "bg-orange-50 text-[#F26722] border-[#F26722]"
                      : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300"
                    }`}
                >
                  {cond}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Practitioner Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="h-72 rounded-3xl bg-white border border-neutral-200 animate-pulse" />
          ))}
        </div>
      ) : nutritionists.length === 0 ? (
        <div className="p-14 text-center rounded-3xl bg-white border-2 border-dashed border-neutral-200 space-y-2.5">
          <Users size={38} className="mx-auto text-neutral-300" />
          <h3 className="text-base font-extrabold text-neutral-900">No Nutritionists Match Your Filters</h3>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            Try clearing your search query or adjusting the condition and experience filters.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 px-5 py-2.5 rounded-xl bg-[#F26722] text-white text-xs font-bold cursor-pointer shadow-xs"
            >
              Show All Nutritionists
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {paginatedNutritionists.map((n) => {
            const specs = Array.isArray(n.specializations) ? n.specializations : [];
            const langs = Array.isArray(n.languages_spoken) ? n.languages_spoken : [];
            const cityState = [n.city, n.state].filter(Boolean).join(", ");
            const startingFee = n.is_online_available !== false ? (n.online_price ?? 0) : (n.offline_price ?? 0);
            const openSlots = Number(n.upcoming_slots_count || 0);

            return (
              <motion.div
                key={n.id}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                onClick={() => onSelectNutritionist(n)}
                className="group bg-white rounded-3xl border border-neutral-200/90 hover:border-[#F26722]/70 shadow-xs hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col justify-between cursor-pointer"
              >
                <div>
                  {/* Subtle Top Accent Bar */}
                  <div className="h-1.5 w-full bg-gradient-to-r from-[#F26722] via-orange-400 to-amber-400 opacity-85 group-hover:opacity-100 transition-opacity" />

                  <div className="p-5 space-y-3.5">
                    {/* Top Row: Avatar + Name + Badges */}
                    <div className="flex items-start gap-3.5">
                      <div className="w-15 h-15 rounded-2xl bg-gradient-to-br from-[#F26722] to-amber-500 text-white flex items-center justify-center font-black text-xl shadow-sm ring-2 ring-orange-100 shrink-0 overflow-hidden">
                        {n.profile_photo ? (
                          <img src={n.profile_photo} alt={n.name} className="w-full h-full object-cover" />
                        ) : (
                          (n.name || "C").charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <h3 className="text-base font-black text-neutral-900 group-hover:text-[#F26722] transition-colors truncate">
                            {n.name}
                          </h3>
                          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" title="Verified Practitioner" />
                        </div>
                        <p className="text-xs font-semibold text-neutral-500 truncate mt-0.5">
                          {n.professional_title || "Clinical Nutritionist"}
                          {n.qualification ? ` • ${n.qualification}` : ""}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F26722] border border-orange-200/80">
                            <Award size={10} /> {n.years_of_experience > 0 ? `${n.years_of_experience}+ yrs exp` : "Clinical Practice"}
                          </span>
                          {openSlots > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                              <Clock size={10} /> {openSlots} slots open
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bio snippet */}
                    {n.professional_bio && (
                      <p className="text-xs text-neutral-600 line-clamp-2 leading-relaxed">
                        {n.professional_bio}
                      </p>
                    )}

                    {/* Specializations */}
                    {specs.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {specs.slice(0, 3).map((s, idx) => (
                          <span key={idx} className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-neutral-100/90 text-neutral-700">
                            {s}
                          </span>
                        ))}
                        {specs.length > 3 && (
                          <span className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-neutral-50 text-neutral-500">
                            +{specs.length - 3} more
                          </span>
                        )}
                      </div>
                    )}

                    {/* Modes, Languages & City */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-neutral-500 pt-0.5">
                      {n.is_online_available !== false && (
                        <span className="inline-flex items-center gap-1 text-neutral-700 font-semibold">
                          <Video size={12} className="text-[#F26722]" /> Online
                        </span>
                      )}
                      {n.is_offline_available && (
                        <span className="inline-flex items-center gap-1 text-neutral-700 font-semibold">
                          <Building2 size={12} className="text-[#F26722]" /> In-Clinic
                        </span>
                      )}
                      {cityState && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin size={12} className="text-neutral-400" /> {cityState}
                        </span>
                      )}
                      {langs.length > 0 && (
                        <span className="truncate text-neutral-400">
                          • {langs.slice(0, 2).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer: Price & CTA */}
                <div className="px-5 py-3.5 bg-neutral-50/80 border-t border-neutral-100 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
                      Starting Fee
                    </span>
                    {hasFreeConsultAvailable ? (
                      <span className="text-xs font-black text-emerald-700">
                        Free with Plan{" "}
                        {startingFee > 0 && <span className="line-through text-neutral-400 font-medium">₹{startingFee}</span>}
                      </span>
                    ) : (
                      <span className="text-base font-black text-neutral-900">
                        ₹{Number(startingFee || 0).toLocaleString("en-IN")}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectNutritionist(n);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F26722] hover:bg-[#d95616] text-white text-xs font-bold shadow-xs transition cursor-pointer active:scale-95"
                  >
                    <span>Book Slot</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {!loading && nutritionists.length > pageSize && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white rounded-2xl border border-neutral-200/90 px-4 py-3 shadow-xs">
          <p className="text-xs font-semibold text-neutral-500">
            Showing{" "}
            <span className="font-bold text-neutral-900">
              {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, nutritionists.length)}
            </span>{" "}
            of <span className="font-bold text-neutral-900">{nutritionists.length}</span> practitioners
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => handlePageChange(safePage - 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:border-[#F26722] hover:text-[#F26722] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <ChevronLeft size={14} /> Prev
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
              .reduce((acc, p, idx, arr) => {
                if (idx > 0 && p - arr[idx - 1] > 1) acc.push("ellipsis-" + p);
                acc.push(p);
                return acc;
              }, [])
              .map((item) =>
                typeof item === "string" ? (
                  <span key={item} className="px-1.5 text-xs font-bold text-neutral-400">
                    ...
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handlePageChange(item)}
                    className={`w-8 h-8 rounded-xl text-xs font-bold transition cursor-pointer ${
                      safePage === item
                        ? "bg-[#F26722] text-white shadow-xs"
                        : "bg-neutral-50 text-neutral-700 border border-neutral-200 hover:border-[#F26722]"
                    }`}
                  >
                    {item}
                  </button>
                )
              )}

            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() => handlePageChange(safePage + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:border-[#F26722] hover:text-[#F26722] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
};

// ===============================
// Complete Nutritionist Detail & Calendar Slot Booking Page
// ===============================
const NutritionistDetailBooking = ({
  nutritionist,
  onBack,
  appointmentType,
  setAppointmentType,
  date,
  setDate,
  allUpcomingSlots,
  fetchingSlots,
  slots,
  handleBook,
  loading,
  pendingSlotId,
  hasFreeConsultAvailable = false,
}) => {
  const [packages, setPackages] = useState([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [buyingPkgId, setBuyingPkgId] = useState(null);

  const todayStr = getTodayStr();
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  useEffect(() => {
    if (!nutritionist?.id) return;
    let mounted = true;
    setLoadingPackages(true);
    getPublicNutritionistPackages({ nutritionist_id: nutritionist.id })
      .then((res) => {
        if (mounted) setPackages(res.data?.packages || []);
      })
      .catch(() => {
        if (mounted) setPackages([]);
      })
      .finally(() => {
        if (mounted) setLoadingPackages(false);
      });
    return () => { mounted = false; };
  }, [nutritionist?.id]);

  // Group upcoming slots by YYYY-MM-DD for calendar highlights
  const slotsByDate = useMemo(() => {
    const map = {};
    allUpcomingSlots.forEach((s) => {
      if (!s.date) return;
      if (!map[s.date]) map[s.date] = [];
      map[s.date].push(s);
    });
    return map;
  }, [allUpcomingSlots]);

  // Auto-select earliest available date if today has 0 slots
  useEffect(() => {
    if (fetchingSlots || allUpcomingSlots.length === 0) return;
    if (!slotsByDate[date] || slotsByDate[date].length === 0) {
      const sortedDates = Object.keys(slotsByDate).sort();
      if (sortedDates.length > 0) {
        const firstDate = sortedDates[0];
        setDate(firstDate);
        const [y, m] = firstDate.split("-").map(Number);
        setCalendarMonth(new Date(y, m - 1, 1));
      }
    }
  }, [allUpcomingSlots, fetchingSlots]);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  }, [calendarMonth]);

  const handleBuyPackage = async (pkg) => {
    try {
      setBuyingPkgId(pkg.id);
      const res = await createPackageOrder(pkg.id);
      const order = res.data || {};
      if (order.free_activated) {
        toast.success(`🎉 ${pkg.title} activated! You are now assigned to ${nutritionist.name}.`);
        return;
      }
      const options = {
        key: order.key,
        amount: order.amount,
        currency: order.currency || "INR",
        order_id: order.order_id,
        name: "TrackIntake",
        description: `${pkg.title} (${pkg.duration_days || 30} Days)`,
        handler: async (response) => {
          try {
            await verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            toast.success(`🎉 ${pkg.title} purchased! You are now assigned to ${nutritionist.name}.`);
          } catch {
            toast.error("Payment completed but verification failed. Please check Billing History.");
          }
        },
        theme: { color: "#F26722" },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to initiate package checkout.");
    } finally {
      setBuyingPkgId(null);
    }
  };

  const isOnline = appointmentType === "VIRTUAL";
  const onlinePrice = nutritionist?.online_price ?? 0;
  const offlinePrice = nutritionist?.offline_price ?? 0;
  const offlineLocation = nutritionist?.offline_location || "";
  const specs = Array.isArray(nutritionist?.specializations) ? nutritionist.specializations : [];
  const langs = Array.isArray(nutritionist?.languages_spoken) ? nutritionist.languages_spoken : [];
  const cityState = [nutritionist?.city, nutritionist?.state].filter(Boolean).join(", ");

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      {/* Back Button */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] hover:border-[#F26722] text-xs sm:text-sm font-bold text-[var(--color-text-strong)] hover:text-[#F26722] transition cursor-pointer shadow-xs"
        >
          <ArrowLeft size={16} />
          <span>Back to All Nutritionists</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Complete Nutritionist Profile & Care Packages */}
        <div className="lg:col-span-5 bg-white text-black rounded-3xl border-2 border-neutral-200 shadow-lg overflow-hidden">
          <div className="p-6 text-white bg-gradient-to-r from-orange-500 via-[#F26722] to-amber-600">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md text-white flex items-center justify-center text-2xl font-black border border-white/30 overflow-hidden shrink-0">
                {nutritionist.profile_photo ? (
                  <img src={nutritionist.profile_photo} alt={nutritionist.name} className="w-full h-full object-cover" />
                ) : (
                  (nutritionist.name || "C").charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-black/20 text-white mb-1">
                  <CheckCircle2 size={11} /> Verified Clinical Nutritionist
                </span>
                <h2 className="text-xl font-black font-[var(--font-primary)] truncate">{nutritionist.name}</h2>
                <p className="text-xs text-white/90 font-medium">
                  {nutritionist.professional_title || "Clinical Nutritionist"}
                  {nutritionist.qualification ? ` • ${nutritionist.qualification}` : ""}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5 text-xs">
            {/* Quick Credentials Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200">
                <span className="text-[10px] font-bold text-neutral-500 block uppercase">Experience</span>
                <span className="font-extrabold text-black text-sm">
                  {nutritionist.years_of_experience > 0 ? `${nutritionist.years_of_experience}+ Years` : "Clinical Practice"}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200">
                <span className="text-[10px] font-bold text-neutral-500 block uppercase">Practice</span>
                <span className="font-extrabold text-black text-xs truncate block">
                  {nutritionist.current_organization || "TrackIntake Network"}
                </span>
              </div>
            </div>

            {nutritionist.professional_bio && (
              <div>
                <h4 className="font-bold text-black mb-1.5 uppercase tracking-wider text-[11px]">About Nutritionist</h4>
                <p className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 text-neutral-800 leading-relaxed">
                  {nutritionist.professional_bio}
                </p>
              </div>
            )}

            {specs.length > 0 && (
              <div>
                <h4 className="font-bold text-black mb-1.5 uppercase tracking-wider text-[11px]">Specializations &amp; Conditions</h4>
                <div className="flex flex-wrap gap-1.5">
                  {specs.map((s, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-lg bg-orange-50 text-[#F26722] border border-orange-200 text-xs font-semibold">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {langs.length > 0 && (
              <div>
                <h4 className="font-bold text-black mb-1.5 uppercase tracking-wider text-[11px]">Languages Spoken</h4>
                <div className="flex flex-wrap gap-1.5">
                  {langs.map((l, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-md bg-neutral-100 text-black border border-neutral-200 text-xs font-medium">
                      {l}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(cityState || offlineLocation) && (
              <div className="p-3.5 rounded-2xl bg-orange-50/70 border border-orange-200 text-black space-y-1">
                {cityState && (
                  <p className="font-bold flex items-center gap-1.5">
                    <MapPin size={13} className="text-[#F26722]" />
                    <span>{cityState}</span>
                  </p>
                )}
                {offlineLocation && offlineLocation !== "Not Available" && (
                  <p className="text-neutral-700 pl-5">{offlineLocation}</p>
                )}
              </div>
            )}

            {/* Care Packages */}
            <div className="pt-2 border-t border-neutral-200">
              <h4 className="font-bold text-black mb-2 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Package size={13} className="text-[#F26722]" /> Care Packages
              </h4>
              {loadingPackages ? (
                <p className="text-xs text-neutral-500">Loading packages...</p>
              ) : packages.length === 0 ? (
                <p className="text-xs text-neutral-500 italic">No care packages published yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="p-3 rounded-2xl border border-neutral-200 bg-neutral-50 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-extrabold text-black text-xs">{pkg.title}</p>
                        <p className="text-[11px] text-neutral-600">
                          {pkg.duration_days || 30} Days{pkg.description ? ` • ${pkg.description}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={buyingPkgId === pkg.id}
                        onClick={() => handleBuyPackage(pkg)}
                        className="shrink-0 px-3 py-1.5 rounded-xl bg-[#F26722] hover:bg-[#d95616] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {buyingPkgId === pkg.id ? "..." : `Buy ₹${Number(pkg.price || 0).toLocaleString("en-IN")}`}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Consultation Mode + Interactive Calendar + Time Slots */}
        <div className="lg:col-span-7 bg-[var(--color-bg-surface)] rounded-3xl border-2 border-[var(--color-border-default)] p-5 sm:p-7 shadow-lg space-y-6">
          {/* Consultation Mode Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
              1. Choose Consultation Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAppointmentType("VIRTUAL")}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${isOnline
                    ? "border-[#F26722] bg-orange-50/60 shadow-xs ring-1 ring-[#F26722]"
                    : "border-neutral-200 bg-white hover:border-neutral-300"
                  }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`p-2 rounded-xl ${isOnline ? "bg-[#F26722] text-white" : "bg-neutral-100 text-neutral-700"}`}>
                    <Video size={15} />
                  </span>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${isOnline ? "text-[#F26722] bg-white border border-orange-200" : "text-neutral-600 bg-neutral-100"}`}>
                    Online Zoom
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-black text-black">Virtual Video Consultation</h4>
                  <p className="text-[11px] text-neutral-600 font-semibold mt-0.5">
                    {hasFreeConsultAvailable ? (
                      <span className="inline-flex items-center gap-1 font-black text-emerald-700">
                        Free with Plan
                        {onlinePrice > 0 && <span className="line-through text-neutral-400 font-medium">₹{onlinePrice}</span>}
                      </span>
                    ) : (
                      <>Rate: <span className="font-black text-[#F26722]">₹{onlinePrice}</span></>
                    )}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAppointmentType("IN_PERSON")}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${!isOnline
                    ? "border-[#F26722] bg-orange-50/60 shadow-xs ring-1 ring-[#F26722]"
                    : "border-neutral-200 bg-white hover:border-neutral-300"
                  }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`p-2 rounded-xl ${!isOnline ? "bg-[#F26722] text-white" : "bg-neutral-100 text-neutral-700"}`}>
                    <Building2 size={15} />
                  </span>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${!isOnline ? "text-[#F26722] bg-white border border-orange-200" : "text-neutral-600 bg-neutral-100"}`}>
                    Clinic Visit
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-black text-black">In-Clinic Consultation</h4>
                  <p className="text-[11px] text-neutral-600 font-semibold mt-0.5">
                    {hasFreeConsultAvailable ? (
                      <span className="inline-flex items-center gap-1 font-black text-emerald-700">
                        Free with Plan
                        {offlinePrice > 0 && <span className="line-through text-neutral-400 font-medium">₹{offlinePrice}</span>}
                      </span>
                    ) : (
                      <>Rate: <span className="font-black text-[#F26722]">₹{offlinePrice}</span></>
                    )}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Interactive Calendar View */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                2. Select Date on Calendar
              </label>
              <div className="flex items-center gap-2 text-[11px] font-semibold text-neutral-600">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Slots Available
                </span>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-neutral-200 bg-white p-4">
              {/* Calendar Month Header */}
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                  className="p-2 rounded-xl hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                >
                  <ChevronLeft size={18} />
                </button>
                <h3 className="text-sm sm:text-base font-black text-black font-[var(--font-primary)]">
                  {calendarMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                </h3>
                <button
                  type="button"
                  onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                  className="p-2 rounded-xl hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              {/* Weekday Labels */}
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-neutral-400 mb-1.5">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((w) => (
                  <div key={w} className="py-1">{w}</div>
                ))}
              </div>

              {/* Day Cells */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((cell, idx) => {
                  if (!cell) return <div key={`empty-${idx}`} />;
                  const isPast = cell.dateStr < todayStr;
                  const daySlots = slotsByDate[cell.dateStr] || [];
                  const hasSlots = daySlots.length > 0;
                  const isSelected = date === cell.dateStr;

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      disabled={isPast}
                      onClick={() => setDate(cell.dateStr)}
                      className={`relative h-12 rounded-xl flex flex-col items-center justify-center transition-all text-xs font-bold ${isPast
                          ? "text-neutral-300 cursor-not-allowed bg-neutral-50/40"
                          : isSelected
                            ? "bg-[#F26722] text-white shadow-md ring-2 ring-[#F26722]/30 cursor-pointer"
                            : hasSlots
                              ? "bg-emerald-50 text-emerald-900 border border-emerald-300 hover:bg-emerald-100 cursor-pointer"
                              : "bg-neutral-50 text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                        }`}
                    >
                      <span>{cell.day}</span>
                      {!isPast && hasSlots && (
                        <span className={`text-[9px] font-bold leading-none mt-0.5 ${isSelected ? "text-white/90" : "text-emerald-700"}`}>
                          {daySlots.length} {daySlots.length === 1 ? "slot" : "slots"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Slots Section */}
          <div className="pt-4 border-t-2 border-[var(--color-border-default)]">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm sm:text-base font-bold text-[var(--color-text-strong)] flex items-center gap-2 font-[var(--font-primary)]">
                <Clock className="text-[var(--color-primary)]" size={17} />
                <span>
                  3. Available Slots for {new Date(date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                </span>
              </h3>
              {fetchingSlots && (
                <span className="text-xs text-[var(--color-primary)] font-semibold animate-pulse">
                  Loading slots...
                </span>
              )}
            </div>

            <SlotPicker
              slots={slots}
              onBook={handleBook}
              loading={loading}
              pendingSlotId={pendingSlotId}
              appointmentType={appointmentType}
              fetchingSlots={fetchingSlots}
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// ===============================
// Complete Practitioner Profile Modal
// ===============================
const ExpertProfileModal = ({ nutritionist, onClose, onSelect }) => {
  const [modalPackages, setModalPackages] = useState([]);
  const [loadingModalPackages, setLoadingModalPackages] = useState(false);
  const [buyingModalPkgId, setBuyingModalPkgId] = useState(null);

  useEffect(() => {
    if (!nutritionist?.id) {
      setModalPackages([]);
      return;
    }
    let mounted = true;
    setLoadingModalPackages(true);
    getPublicNutritionistPackages({ nutritionist_id: nutritionist.id })
      .then((res) => {
        if (mounted) {
          setModalPackages(res.data?.packages || []);
        }
      })
      .catch(() => {
        if (mounted) setModalPackages([]);
      })
      .finally(() => {
        if (mounted) setLoadingModalPackages(false);
      });
    return () => {
      mounted = false;
    };
  }, [nutritionist?.id]);

  if (!nutritionist) return null;
  const isExpert = nutritionist.nutritionist_type === "expert" || !nutritionist.nutritionist_name;
  const name = nutritionist.name || nutritionist.nutritionist_name || "Nutritionist";
  const title = nutritionist.professional_title || "Clinical Nutritionist & Dietitian";
  const qual = nutritionist.qualification || "";
  const exp = nutritionist.years_of_experience || 0;
  const org = nutritionist.current_organization || "";
  const bio = nutritionist.professional_bio || "";
  const specs = nutritionist.specializations || [];
  const langs = nutritionist.languages_spoken || [];
  const loc = nutritionist.offline_location || "";
  const cityState = [nutritionist.city, nutritionist.state].filter(Boolean).join(", ");
  const photo = nutritionist.profile_photo;

  const handleBuyModalPackage = async (pkg) => {
    try {
      setBuyingModalPkgId(pkg.id);
      const res = await createPackageOrder(pkg.id);
      const order = res.data || {};
      if (order.free_activated) {
        toast.success(`🎉 ${pkg.title} activated! You are now assigned to ${name}.`);
        onClose();
        return;
      }
      const options = {
        key: order.key,
        amount: order.amount,
        currency: order.currency || "INR",
        order_id: order.order_id,
        name: "TrackIntake",
        description: `${pkg.title} (${pkg.duration_days || 30} Days)`,
        handler: async (response) => {
          try {
            await verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            toast.success(`🎉 ${pkg.title} purchased! You are now assigned to ${name}.`);
            onClose();
          } catch (err) {
            toast.error("Payment completed but verification failed. Please check Billing History.");
          }
        },
        theme: { color: "#F26722" },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to initiate package checkout.");
    } finally {
      setBuyingModalPkgId(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 font-[var(--font-secondary)]">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white text-black rounded-3xl max-w-xl w-full shadow-2xl border-2 border-neutral-200 overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Header Ribbon */}
        <div className="p-5 text-white relative bg-gradient-to-r from-orange-500 via-[#F26722] to-amber-600">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md text-white flex items-center justify-center text-xl font-black border border-white/30 overflow-hidden shrink-0">
              {photo ? (
                <img src={photo} alt={name} className="w-full h-full object-cover" />
              ) : (
                name.charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/25">
                  {isExpert ? "Specialist Expert" : "In-House Nutritionist"}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-white bg-black/20 px-2 py-0.5 rounded-full">
                  <CheckCircle2 size={11} className="text-white" /> Verified Practitioner
                </span>
              </div>
              <h3 className="text-lg font-black font-[var(--font-primary)] text-white">{name}</h3>
              <p className="text-xs text-white/90 font-medium">
                {title} {qual ? `• ${qual}` : ""} {cityState ? `• ${cityState}` : ""}
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs bg-white text-black">
          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
              <span className="text-[10px] font-bold text-neutral-500 block uppercase">Experience</span>
              <span className="font-extrabold text-black text-sm">{exp > 0 ? `${exp}+ Years` : "Clinical Practice"}</span>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
              <span className="text-[10px] font-bold text-neutral-500 block uppercase">Hospital / Clinic</span>
              <span className="font-extrabold text-black text-xs truncate block">{org || "TrackIntake Clinical Network"}</span>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold text-neutral-500 block uppercase">Consultation Modes</span>
              <span className="font-extrabold text-black text-xs">Virtual & Clinic</span>
            </div>
          </div>

          {/* Bio */}
          {bio && (
            <div>
              <h4 className="font-bold text-black mb-1 uppercase tracking-wider text-[11px]">About Practitioner</h4>
              <p className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-black leading-relaxed italic">
                "{bio}"
              </p>
            </div>
          )}

          {/* Specializations */}
          {specs.length > 0 && (
            <div>
              <h4 className="font-bold text-black mb-1.5 uppercase tracking-wider text-[11px]">Clinical Specializations</h4>
              <div className="flex flex-wrap gap-1.5">
                {specs.map((s, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-lg bg-orange-50 text-[#F26722] border border-orange-200 text-xs font-semibold">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Languages */}
          {langs.length > 0 && (
            <div>
              <h4 className="font-bold text-black mb-1 uppercase tracking-wider text-[11px]">Languages Spoken</h4>
              <div className="flex flex-wrap gap-1.5">
                {langs.map((l, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-md bg-neutral-100 text-black border border-neutral-200 text-xs font-medium">
                    {l}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Location & Clinic Address */}
          {(cityState || loc) && (
            <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-200 text-black text-xs space-y-1">
              {cityState && (
                <div>
                  <span className="font-bold flex items-center gap-1 text-black">
                    <MapPin size={12} className="text-[#F26722]" /> Practice City &amp; State: <span className="font-semibold">{cityState}</span>
                  </span>
                </div>
              )}
              {loc && (
                <div>
                  <span className="font-bold block mb-0.5 flex items-center gap-1 text-black">
                    <MapPin size={12} className="text-[#F26722]" /> Clinic Address:
                  </span>
                  <span>{loc}</span>
                </div>
              )}
            </div>
          )}

          {/* Care Packages */}
          <div>
            <h4 className="font-bold text-black mb-2 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Package size={13} className="text-[#F26722]" /> Care Packages
            </h4>
            {loadingModalPackages ? (
              <p className="text-xs text-neutral-500">Loading packages...</p>
            ) : modalPackages.length === 0 ? (
              <p className="text-xs text-neutral-500 italic">No care packages published yet.</p>
            ) : (
              <div className="space-y-2.5">
                {modalPackages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="p-3 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-black text-xs">{pkg.title}</p>
                      <p className="text-[11px] text-neutral-600">
                        {pkg.duration_days || 30} Days
                        {pkg.description ? ` • ${pkg.description}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={buyingModalPkgId === pkg.id}
                      onClick={() => handleBuyModalPackage(pkg)}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-[#F26722] hover:bg-[#d95616] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      {buyingModalPkgId === pkg.id ? "..." : `Buy ₹${Number(pkg.price || 0).toLocaleString("en-IN")}`}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-neutral-200 flex items-center justify-end gap-2 bg-neutral-50">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:text-black hover:bg-neutral-100 transition cursor-pointer"
          >
            Close
          </button>
          {onSelect && (
            <button
              onClick={() => {
                onSelect(nutritionist.id);
                onClose();
              }}
              className="px-5 py-2 rounded-xl bg-[#F26722] hover:bg-[#d95616] text-white text-xs font-black shadow-md cursor-pointer transition active:scale-95"
            >
              Select & View Slots
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default BookAppointment;
