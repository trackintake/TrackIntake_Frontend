import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Mail,
  Phone,
  ShieldCheck,
  Key,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Users,
  Utensils,
  CreditCard,
  Calendar,
  Award,
  RotateCw,
  Video,
  Sparkles,
  Activity,
  Check,
  BadgeCheck,
  MessageSquare,
  MapPin,
  DollarSign,
  Clock,
  Edit3,
  Save,
  AlertTriangle,
  Upload,
  FileText,
  ExternalLink,
  Briefcase,
  Globe,
  Camera,
  X,
  ArrowRight,
  Package,
  Plus,
  Trash2,
} from "lucide-react";
import { NavLink, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import {
  getNutritionistProfile,
  updateNutritionistProfile,
  changeNutritionistPassword,
  getNutritionistPackages,
  createNutritionistPackage,
  updateNutritionistPackage,
  deleteNutritionistPackage,
} from "../../../api/nutritionistApi";
import BackButton from "./BackButton";

const ALL_SPECIALIZATIONS = [
  "Weight Management (Loss/Gain)",
  "Diabetes & Blood Sugar Control",
  "PCOS / PCOD Management",
  "Thyroid & Hormonal Health",
  "Sports & Athletic Nutrition",
  "Kidney & Renal Health",
  "Cardiac & Heart Wellness",
  "Pediatric & Child Nutrition",
  "Gut Health, IBS & Digestion",
  "Post-Pregnancy Recovery",
  "Hypertension & Blood Pressure",
  "Ketogenic & Low Carb Diets",
];

const PulsingDotsLoader = ({ text = "Loading Profile Details..." }) => (
  <div className="flex flex-col items-center justify-center gap-3">
    <div className="flex items-center gap-1.5">
      <div className="w-2.5 h-2.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:-0.3s]" />
      <div className="w-2.5 h-2.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:-0.15s]" />
      <div className="w-2.5 h-2.5 rounded-full bg-[var(--color-primary)] animate-bounce" />
    </div>
    <p className="text-xs font-semibold text-[var(--color-text-muted)] animate-pulse">{text}</p>
  </div>
);

const NutritionistProfile = () => {
  const { user: authUser } = useAuth();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [changingPassword, setChangingPassword] = useState(false);

  // Profile data from backend
  const [profileData, setProfileData] = useState(null);

  // Edit Mode States
  const [isEditingBasic, setIsEditingBasic] = useState(false);
  const [savingBasic, setSavingBasic] = useState(false);

  const [isEditingProfessional, setIsEditingProfessional] = useState(false);
  const [savingProfessional, setSavingProfessional] = useState(false);

  const [isEditingSpecializations, setIsEditingSpecializations] = useState(false);
  const [savingSpecializations, setSavingSpecializations] = useState(false);

  const [isEditingAppointment, setIsEditingAppointment] = useState(false);
  const [savingAppointment, setSavingAppointment] = useState(false);

  const [uploadingDoc, setUploadingDoc] = useState(null);

  // Form States
  const [basicForm, setBasicForm] = useState({
    full_name: "",
    phone_number: "",
    gender: "",
    date_of_birth: "",
    city: "",
    state: "",
    country: "",
  });

  const [professionalForm, setProfessionalForm] = useState({
    professional_title: "",
    qualification: "",
    registration_number: "",
    issuing_authority: "",
    years_of_experience: 0,
    current_organization: "",
    professional_bio: "",
    languages_spoken: "",
  });

  const [selectedSpecializations, setSelectedSpecializations] = useState([]);

  const [appointmentForm, setAppointmentForm] = useState({
    is_online_available: true,
    is_offline_available: false,
    offline_location: "",
    online_price: "",
    offline_price: "",
    offline_payment_required: true,
  });

  // Password Form state
  const [passwordData, setPasswordData] = useState({
    old_password: "",
    new_password: "",
    confirm_password: "",
  });

  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Care Packages State
  const [packages, setPackages] = useState([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [packagesReadOnly, setPackagesReadOnly] = useState(false);
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [editingPackage, setEditingPackage] = useState(null);
  const [savingPackage, setSavingPackage] = useState(false);
  const [deletingPkgId, setDeletingPkgId] = useState(null);
  const [packageForm, setPackageForm] = useState({
    title: "",
    duration_value: 1,
    duration_unit: "months",
    price: "",
    description: "",
    features_text: "",
    is_active: true,
  });

  const fetchPackages = async () => {
    try {
      setLoadingPackages(true);
      const res = await getNutritionistPackages();
      setPackages(res.data?.packages || []);
      setPackagesReadOnly(Boolean(res.data?.is_readonly));
    } catch (err) {
      console.error("Failed to fetch care packages:", err);
    } finally {
      setLoadingPackages(false);
    }
  };

  // Fetch nutritionist profile
  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await getNutritionistProfile();
      if (res.data) {
        setProfileData(res.data);
        const u = res.data.user || {};
        const nutri = res.data.nutritionist_profile || {};
        const contact = res.data.contact_details || {};

        setBasicForm({
          full_name: u.full_name || "",
          phone_number: contact.mobile_number || u.phone_number || "",
          gender: contact.gender || "",
          date_of_birth: contact.date_of_birth || "",
          city: contact.city || "",
          state: contact.state || "",
          country: contact.country || "",
        });

        setProfessionalForm({
          professional_title: nutri.professional_title || "Clinical Nutritionist",
          qualification: nutri.qualification || "",
          registration_number: nutri.registration_number || "",
          issuing_authority: nutri.issuing_authority || "",
          years_of_experience: nutri.years_of_experience || 0,
          current_organization: nutri.current_organization || "",
          professional_bio: nutri.professional_bio || "",
          languages_spoken: Array.isArray(nutri.languages_spoken)
            ? nutri.languages_spoken.join(", ")
            : nutri.languages_spoken || "English, Hindi",
        });

        setSelectedSpecializations(
          Array.isArray(nutri.specializations) ? nutri.specializations : []
        );

        setAppointmentForm({
          is_online_available: nutri.is_online_available ?? true,
          is_offline_available: nutri.is_offline_available ?? false,
          offline_location: nutri.offline_location || "",
          online_price: nutri.online_price ?? 0,
          offline_price: nutri.offline_price ?? 0,
          offline_payment_required: nutri.offline_payment_required ?? true,
        });
      }
    } catch (err) {
      console.error("Failed to load profile from backend:", err);
      if (authUser) {
        setProfileData((prev) => prev || {
          user: authUser,
          nutritionist_profile: { nutritionist_type: "inhouse", is_verified: true, is_virtual_enabled: true },
          contact_details: {},
          practice_metrics: { assigned_patients_count: 0, total_diet_plans: 0, active_diet_plans: 0 },
          subscription: { has_plan: true, plan_name: "Active Plan", is_active: true },
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
    fetchPackages();
  }, [authUser]);

  // Support deep-linking from Setup Checklist (?edit=pricing or #pricing-section or ?section=packages)
  useEffect(() => {
    if (loading || !profileData) return;
    const editParam = searchParams.get("edit");
    const sectionParam = searchParams.get("section");
    if (editParam === "pricing" || window.location.hash === "#pricing-section") {
      if (editParam === "pricing") {
        setIsEditingAppointment(true);
      }
      setTimeout(() => {
        const el = document.getElementById("pricing-section");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    } else if (sectionParam === "packages" || window.location.hash === "#packages-section") {
      setTimeout(() => {
        const el = document.getElementById("packages-section");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    }
  }, [loading, profileData, searchParams]);

  const openCreatePackageModal = () => {
    setEditingPackage(null);
    setPackageForm({
      title: "",
      duration_value: 1,
      duration_unit: "months",
      price: "",
      description: "",
      features_text: "",
      is_active: true,
    });
    setShowPackageModal(true);
  };

  const openEditPackageModal = (pkg) => {
    setEditingPackage(pkg);
    const days = Number(pkg.duration_days || 30);
    const unit = days % 30 === 0 ? "months" : days % 7 === 0 ? "weeks" : "days";
    const val = unit === "months" ? days / 30 : unit === "weeks" ? days / 7 : days;
    setPackageForm({
      title: pkg.title || "",
      duration_value: val,
      duration_unit: unit,
      price: pkg.price ?? "",
      description: pkg.description || "",
      features_text: Array.isArray(pkg.features) ? pkg.features.join("\n") : "",
      is_active: pkg.is_active !== false,
    });
    setShowPackageModal(true);
  };

  const handleSavePackage = async (e) => {
    e.preventDefault();
    if (!packageForm.title.trim()) {
      toast.error("Please enter a package title.");
      return;
    }
    if (packageForm.price === "" || Number(packageForm.price) < 0) {
      toast.error("Please enter a valid package price.");
      return;
    }
    setSavingPackage(true);
    try {
      const features = packageForm.features_text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const val = Math.max(1, Number(packageForm.duration_value) || 1);
      const multiplier =
        packageForm.duration_unit === "months"
          ? 30
          : packageForm.duration_unit === "weeks"
          ? 7
          : 1;
      const payload = {
        title: packageForm.title.trim(),
        duration_days: val * multiplier,
        price: Number(packageForm.price),
        description: packageForm.description.trim(),
        features,
        is_active: Boolean(packageForm.is_active),
      };
      if (editingPackage) {
        await updateNutritionistPackage(editingPackage.id, payload);
        toast.success("Care package updated!");
      } else {
        await createNutritionistPackage(payload);
        toast.success("Care package created!");
      }
      setShowPackageModal(false);
      fetchPackages();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to save care package.");
    } finally {
      setSavingPackage(false);
    }
  };

  const handleTogglePackageActive = async (pkg) => {
    try {
      await updateNutritionistPackage(pkg.id, { is_active: !pkg.is_active });
      toast.success(`Package ${!pkg.is_active ? "activated" : "paused"}`);
      fetchPackages();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to update package status.");
    }
  };

  const handleDeletePackage = async (pkgId) => {
    if (!window.confirm("Delete this care package? Existing buyers keep their records, and new patients won't see it.")) {
      return;
    }
    setDeletingPkgId(pkgId);
    try {
      await deleteNutritionistPackage(pkgId);
      toast.success("Care package removed.");
      fetchPackages();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to delete care package.");
    } finally {
      setDeletingPkgId(null);
    }
  };

  // Handle Basic Info Save
  const handleBasicSubmit = async (e) => {
    e.preventDefault();
    setSavingBasic(true);
    try {
      const res = await updateNutritionistProfile({
        full_name: basicForm.full_name,
        phone_number: basicForm.phone_number,
        gender: basicForm.gender,
        date_of_birth: basicForm.date_of_birth || null,
        city: basicForm.city,
        state: basicForm.state,
        country: basicForm.country,
      });
      toast.success(res.data?.message || "Basic information updated successfully!");
      setIsEditingBasic(false);
      fetchProfile();
      window.dispatchEvent(new Event("nutri_profile_updated"));
    } catch (err) {
      console.error("Failed to update basic info:", err);
      const errData = err.response?.data;
      const msg = errData?.error || errData?.detail || (typeof errData === 'object' && errData ? Object.values(errData).flat().join(', ') : "Failed to update basic info.");
      toast.error(msg);
    } finally {
      setSavingBasic(false);
    }
  };

  // Handle Professional Info Save
  const handleProfessionalSubmit = async (e) => {
    e.preventDefault();
    setSavingProfessional(true);
    try {
      const langs = professionalForm.languages_spoken
        .split(",")
        .map((l) => l.trim())
        .filter(Boolean);

      const res = await updateNutritionistProfile({
        professional_title: professionalForm.professional_title,
        qualification: professionalForm.qualification,
        registration_number: professionalForm.registration_number,
        issuing_authority: professionalForm.issuing_authority,
        years_of_experience: parseInt(professionalForm.years_of_experience) || 0,
        current_organization: professionalForm.current_organization,
        professional_bio: professionalForm.professional_bio,
        languages_spoken: JSON.stringify(langs),
      });
      toast.success(res.data?.message || "Professional details updated successfully!");
      setIsEditingProfessional(false);
      fetchProfile();
    } catch (err) {
      console.error("Failed to update professional details:", err);
      const errData = err.response?.data;
      const msg = errData?.error || errData?.detail || (typeof errData === 'object' && errData ? Object.values(errData).flat().join(', ') : "Failed to update professional details.");
      toast.error(msg);
    } finally {
      setSavingProfessional(false);
    }
  };

  // Handle Specializations Save
  const handleSpecializationsSubmit = async (e) => {
    e.preventDefault();
    if (selectedSpecializations.length === 0) {
      toast.error("Please select at least 1 area of clinical specialization.");
      return;
    }
    setSavingSpecializations(true);
    try {
      const res = await updateNutritionistProfile({
        specializations: JSON.stringify(selectedSpecializations),
      });
      toast.success(res.data?.message || "Specializations updated successfully!");
      setIsEditingSpecializations(false);
      fetchProfile();
    } catch (err) {
      console.error("Failed to update specializations:", err);
      const errData = err.response?.data;
      const msg = errData?.error || errData?.detail || (typeof errData === 'object' && errData ? Object.values(errData).flat().join(', ') : "Failed to update specializations.");
      toast.error(msg);
    } finally {
      setSavingSpecializations(false);
    }
  };

  // Toggle Specialization Tag
  const toggleSpecialization = (spec) => {
    setSelectedSpecializations((prev) =>
      prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]
    );
  };

  // Handle Appointment & Price Update
  const handleAppointmentSubmit = async (e) => {
    e.preventDefault();
    setSavingAppointment(true);
    try {
      const payload = {
        is_online_available: appointmentForm.is_online_available,
        is_offline_available: appointmentForm.is_offline_available,
        offline_location: appointmentForm.offline_location,
        offline_payment_required: appointmentForm.offline_payment_required,
      };
      // Only Specialist Experts can set custom prices; In-House rates are standardized centrally
      if (nutriProfile?.nutritionist_type === "expert") {
        payload.online_price = parseFloat(appointmentForm.online_price || 0);
        payload.offline_price = parseFloat(appointmentForm.offline_price || 0);
      }
      const res = await updateNutritionistProfile(payload);
      toast.success(res.data?.message || "Appointment settings updated!");
      setIsEditingAppointment(false);
      fetchProfile();
      window.dispatchEvent(new Event("nutri_profile_updated"));
    } catch (err) {
      console.error("Failed to update appointment settings:", err);
      const errData = err.response?.data;
      const msg = errData?.error || errData?.detail || (typeof errData === 'object' && errData ? Object.values(errData).flat().join(', ') : "Failed to update appointment settings.");
      toast.error(msg);
    } finally {
      setSavingAppointment(false);
    }
  };

  // Handle Document File Upload Directly
  const handleFileUpload = async (fieldName, file) => {
    if (!file) return;
    setUploadingDoc(fieldName);
    const toastId = toast.loading(`Uploading ${fieldName.replace(/_/g, " ")}...`);

    const formData = new FormData();
    formData.append(fieldName, file);

    try {
      await updateNutritionistProfile(formData);
      toast.update(toastId, {
        render: "Document uploaded & saved successfully!",
        type: "success",
        isLoading: false,
        autoClose: 3500,
        closeButton: true,
      });
      fetchProfile();
    } catch (err) {
      console.error("Document upload failed:", err);
      const errData = err.response?.data;
      const msg = errData?.error || errData?.detail || "Failed to upload document.";
      toast.update(toastId, {
        render: msg,
        type: "error",
        isLoading: false,
        autoClose: 4000,
        closeButton: true,
      });
    } finally {
      setUploadingDoc(null);
    }
  };

  // Handle Password Change
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const { old_password, new_password, confirm_password } = passwordData;

    if (!old_password || !new_password || !confirm_password) {
      toast.error("Please fill in all password fields.");
      return;
    }

    if (new_password.length < 8) {
      toast.error("New password must be at least 8 characters long.");
      return;
    }

    if (new_password !== confirm_password) {
      toast.error("New password and confirm password do not match.");
      return;
    }

    if (old_password === new_password) {
      toast.error("New password must be different from current password.");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await changeNutritionistPassword(passwordData);
      toast.success(res.data?.message || "Password changed successfully!");
      setPasswordData({
        old_password: "",
        new_password: "",
        confirm_password: "",
      });
    } catch (err) {
      console.error("Failed to change password:", err);
      const errData = err.response?.data;
      const msg = errData?.error || errData?.detail || "Failed to update password.";
      toast.error(msg);
    } finally {
      setChangingPassword(false);
    }
  };

  // Password strength calculation
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: "None", color: "bg-[var(--color-border-default)]", text: "text-[var(--color-text-muted)]" };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (/[A-Z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

    switch (score) {
      case 1:
        return { score: 25, label: "Weak", color: "bg-rose-500", text: "text-rose-500" };
      case 2:
        return { score: 50, label: "Fair", color: "bg-amber-500", text: "text-amber-500" };
      case 3:
        return { score: 75, label: "Good", color: "bg-[var(--color-primary-light)]", text: "text-[var(--color-primary)]" };
      case 4:
        return { score: 100, label: "Strong", color: "bg-[var(--color-primary)]", text: "text-[var(--color-primary)]" };
      default:
        return { score: 0, label: "Too Short", color: "bg-[var(--color-border-default)]", text: "text-[var(--color-text-muted)]" };
    }
  };

  const strength = getPasswordStrength(passwordData.new_password);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[70vh]">
        <PulsingDotsLoader />
      </div>
    );
  }

  const user = profileData?.user || authUser || {};
  const nutriProfile = profileData?.nutritionist_profile || {};
  const contactDetails = profileData?.contact_details || {};
  const metrics = profileData?.practice_metrics || {};
  const sub = profileData?.subscription || {};

  const fullName = user.full_name || authUser?.full_name || "Nutritionist Practitioner";
  const email = user.email || authUser?.email || "nutritionist@trackintake.co.in";
  const role = user.role || authUser?.role || "Nutritionist";
  const dateJoined = user.date_joined || authUser?.date_joined;

  const initials = fullName
    ? fullName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "DR";

  const memberSince = dateJoined
    ? new Date(dateJoined).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Active Practitioner";

  const isActive = user.is_active !== undefined ? user.is_active : true;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8 font-[var(--font-secondary)] text-[var(--color-text-strong)]">
      <div>
        <BackButton label="Back to Dashboard" to="/nutritionist" />
      </div>

      {/* ⚠️ Subscription & Admin Approval Prompt */}
      {(!sub?.has_plan || !sub?.is_active) && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 sm:p-5 rounded-3xl bg-[var(--color-bg-surface)] border-2 border-amber-400 text-center shadow-xs space-y-2"
        >
          <div className="flex items-center justify-center gap-2 text-[var(--color-text-strong)] font-black text-sm sm:text-base">
            <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
            <span>Buy subscription and admin will approve your account</span>
          </div>
          <p className="text-xs text-[var(--color-text-default)] max-w-xl mx-auto leading-relaxed">
            You can view and edit your profile details below. To begin consulting patients, please purchase a practitioner plan so admin can review and approve your account.
          </p>
          <div className="pt-1">
            <NavLink
              to="/nutritionist/subscription"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white font-bold text-xs shadow-xs transition-all"
            >
              <span>View Plans & Subscribe</span>
              <ArrowRight size={13} />
            </NavLink>
          </div>
        </motion.div>
      )}

      {/* ── Practitioner Profile Hero Card ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="relative overflow-hidden rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs p-4 sm:p-8"
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          {/* Avatar & Practitioner Bio */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative group">
              {nutriProfile.profile_photo ? (
                <img
                  src={nutriProfile.profile_photo}
                  alt={fullName}
                  className="h-20 w-20 sm:h-24 sm:w-24 rounded-3xl object-cover border-2 border-[var(--color-primary)] shadow-md"
                />
              ) : (
                <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-3xl bg-[var(--color-primary-bg-subtle)] text-[var(--color-primary)] border-2 border-[var(--color-border-hover)] font-extrabold text-2xl sm:text-3xl flex items-center justify-center font-[var(--font-primary)] flex-shrink-0 shadow-xs">
                  {initials}
                </div>
              )}

              {/* Photo Upload Overlay Button */}
              <label
                className="absolute -bottom-1 -right-1 p-2 bg-[var(--color-primary)] text-white rounded-full shadow-md cursor-pointer hover:scale-110 transition-transform"
                title="Update Profile Photo"
              >
                <Camera size={14} />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileUpload("profile_photo", e.target.files[0])}
                />
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-black font-[var(--font-primary)] text-[var(--color-text-strong)] tracking-tight">
                  {fullName}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-primary-bg-subtle)] text-[var(--color-primary)] border border-[var(--color-border-hover)]">
                  <Award size={13} />
                  {nutriProfile.professional_title || "Clinical Nutritionist"}
                </span>
                {nutriProfile.is_verified ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <BadgeCheck size={13} /> Verified Practitioner
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-orange-50 text-orange-800 border-2 border-orange-200 shadow-xs">
                    <Clock size={13} className="text-orange-600" /> Verification Pending Admin Review
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 flex-wrap text-xs sm:text-sm text-[var(--color-text-muted)] font-medium">
                <span className="flex items-center gap-1.5">
                  <Mail size={14} className="text-[var(--color-primary)]" />
                  {email}
                </span>
                <span className="hidden sm:inline opacity-30">•</span>
                <span className="flex items-center gap-1.5">
                  <Phone size={14} className="text-[var(--color-primary)]" />
                  {contactDetails.mobile_number || user.phone_number || "No phone added"}
                </span>
                <span className="hidden sm:inline opacity-30">•</span>
                <span className="flex items-center gap-1.5">
                  <Calendar size={14} className="text-[var(--color-primary)]" />
                  Practicing since {memberSince}
                </span>
                {(contactDetails.city || contactDetails.state) && (
                  <>
                    <span className="hidden sm:inline opacity-30">•</span>
                    <span className="flex items-center gap-1.5">
                      <MapPin size={14} className="text-[var(--color-primary)]" />
                      {[contactDetails.city, contactDetails.state].filter(Boolean).join(", ")}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Sync Button */}
          <div className="flex items-center gap-3 self-stretch sm:self-auto justify-end">
            <button
              onClick={fetchProfile}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] hover:bg-[var(--color-bg-interactive-subtle)] hover:text-[var(--color-primary)] transition-all text-xs font-bold cursor-pointer shadow-xs active:scale-98"
              title="Refresh profile details"
            >
              <RotateCw size={14} className={loading ? "animate-spin text-[var(--color-primary)]" : ""} />
              <span>Sync Details</span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* ── Key Practice Metrics Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Assigned Patients */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.25 }}
          className="p-5 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs hover:border-[var(--color-border-hover)] transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
              Assigned Patients
            </span>
            <div className="p-2.5 rounded-2xl bg-[var(--color-primary-bg-subtle)] text-[var(--color-primary)] border border-[var(--color-border-hover)]">
              <Users size={18} />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-black text-[var(--color-text-strong)] font-[var(--font-primary)]">
              {metrics.assigned_patients_count || 0}
            </span>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">Active under your care</p>
          </div>
        </motion.div>

        {/* Metric 2: Diet Plans Formulated */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.25 }}
          className="p-5 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs hover:border-[var(--color-border-hover)] transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
              Diet Plans Created
            </span>
            <div className="p-2.5 rounded-2xl bg-[var(--color-primary-bg-subtle)] text-[var(--color-primary)] border border-[var(--color-border-hover)]">
              <Utensils size={18} />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-black text-[var(--color-text-strong)] font-[var(--font-primary)]">
              {metrics.total_diet_plans || 0}
            </span>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">Custom clinical formulations</p>
          </div>
        </motion.div>

        {/* Metric 3: Consultation Modes */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.25 }}
          className="p-5 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs hover:border-[var(--color-border-hover)] transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
              Practice Availability
            </span>
            <div className="p-2.5 rounded-2xl bg-[var(--color-primary-bg-subtle)] text-[var(--color-primary)] border border-[var(--color-border-hover)]">
              <Video size={18} />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-base sm:text-lg font-black text-[var(--color-text-strong)] font-[var(--font-primary)]">
              {nutriProfile.is_online_available && nutriProfile.is_offline_available
                ? "Online & In-Clinic"
                : nutriProfile.is_online_available
                ? "Online Consultations"
                : nutriProfile.is_offline_available
                ? "In-Clinic Only"
                : "Unavailable"}
            </span>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Online: ₹{nutriProfile.online_price || 0} | Offline: ₹{nutriProfile.offline_price || 0}
            </p>
          </div>
        </motion.div>

        {/* Metric 4: Subscription Status */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.25 }}
          className="p-5 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs hover:border-[var(--color-border-hover)] transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
              Practitioner Tier
            </span>
            <div className="p-2.5 rounded-2xl bg-[var(--color-primary-bg-subtle)] text-[var(--color-primary)] border border-[var(--color-border-hover)]">
              <CreditCard size={18} />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-lg font-black text-[var(--color-text-strong)] font-[var(--font-primary)] truncate block">
              {sub.has_plan && sub.is_active ? sub.plan_name : "No Active Plan"}
            </span>
            <p className="text-xs font-semibold text-[var(--color-primary)] mt-0.5">
              {sub.has_plan && sub.is_active && sub.remaining_days
                ? `${sub.remaining_days} days remaining`
                : "Buy subscription to get approved"}
            </p>
          </div>
        </motion.div>
      </div>

      {/* ── Main Profile Content (2 Columns Layout) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        
        {/* Left Column: All Core Registration Information (7 Columns) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* ── CARD 1: Basic Info & Contact Details (Step 1) ── */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.25 }}
            className="p-6 sm:p-7 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--color-border-default)]">
              <div>
                <h2 className="text-lg font-bold font-[var(--font-primary)] text-[var(--color-text-strong)] flex items-center gap-2">
                  <User size={18} className="text-[var(--color-primary)]" />
                  1. Basic Information & Contact
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Personal identity credentials and contact information.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsEditingBasic(!isEditingBasic)}
                className="px-3.5 py-1.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] hover:bg-[var(--color-bg-interactive-subtle)] text-xs font-bold text-[var(--color-text-strong)] transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Edit3 size={13} className="text-[var(--color-primary)]" />
                {isEditingBasic ? "Cancel" : "Edit Basic Info"}
              </button>
            </div>

            {!isEditingBasic ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Full Name
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">{fullName}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Email Address (Verified)
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)] truncate">{email}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Phone Number
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {contactDetails.mobile_number || user.phone_number || "Not provided"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Gender
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)] capitalize">
                    {contactDetails.gender || "Not specified"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Date of Birth
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {contactDetails.date_of_birth || "Not specified"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    City
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {contactDetails.city || "Not specified"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    State
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {contactDetails.state || "Not specified"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Country
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {contactDetails.country || "Not specified"}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBasicSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={basicForm.full_name}
                      onChange={(e) => setBasicForm({ ...basicForm, full_name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Phone Number *</label>
                    <input
                      type="text"
                      required
                      value={basicForm.phone_number}
                      onChange={(e) => setBasicForm({ ...basicForm, phone_number: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Gender</label>
                    <select
                      value={basicForm.gender}
                      onChange={(e) => setBasicForm({ ...basicForm, gender: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                      <option value="prefer_not_to_say">Prefer not to say</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Date of Birth</label>
                    <input
                      type="date"
                      value={basicForm.date_of_birth}
                      onChange={(e) => setBasicForm({ ...basicForm, date_of_birth: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:col-span-2">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[var(--color-text-strong)]">City</label>
                      <input
                        type="text"
                        value={basicForm.city}
                        onChange={(e) => setBasicForm({ ...basicForm, city: e.target.value })}
                        placeholder="e.g. Mumbai"
                        className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[var(--color-text-strong)]">State</label>
                      <input
                        type="text"
                        value={basicForm.state}
                        onChange={(e) => setBasicForm({ ...basicForm, state: e.target.value })}
                        placeholder="e.g. Maharashtra"
                        className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[var(--color-text-strong)]">Country</label>
                      <input
                        type="text"
                        value={basicForm.country}
                        onChange={(e) => setBasicForm({ ...basicForm, country: e.target.value })}
                        placeholder="e.g. India"
                        className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingBasic(false)}
                    className="px-4 py-2 rounded-xl border border-[var(--color-border-default)] text-xs font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text-strong)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingBasic}
                    className="px-5 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-98 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingBasic ? "Saving..." : "Save Basic Info"}</span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>

          {/* ── CARD 2: Professional Qualifications & Bio (Step 2) ── */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.25 }}
            className="p-6 sm:p-7 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--color-border-default)]">
              <div>
                <h2 className="text-lg font-bold font-[var(--font-primary)] text-[var(--color-text-strong)] flex items-center gap-2">
                  <Briefcase size={18} className="text-[var(--color-primary)]" />
                  2. Professional Qualifications & Practice
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Academic qualifications, registration license, and background.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsEditingProfessional(!isEditingProfessional)}
                className="px-3.5 py-1.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] hover:bg-[var(--color-bg-interactive-subtle)] text-xs font-bold text-[var(--color-text-strong)] transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Edit3 size={13} className="text-[var(--color-primary)]" />
                {isEditingProfessional ? "Cancel" : "Edit Professional Details"}
              </button>
            </div>

            {!isEditingProfessional ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Professional Title
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {nutriProfile.professional_title || "Clinical Nutritionist"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Highest Qualification
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {nutriProfile.qualification || "Not specified"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Registration / License No.
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {nutriProfile.registration_number || "Not specified"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Issuing Authority
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {nutriProfile.issuing_authority || "Not specified"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Years of Experience
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {nutriProfile.years_of_experience || 0} Years
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Current Organization
                  </span>
                  <p className="text-sm font-bold text-[var(--color-text-strong)]">
                    {nutriProfile.current_organization || "Independent Practice"}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Languages Spoken
                  </span>
                  <p className="text-sm font-semibold text-[var(--color-text-strong)]">
                    {Array.isArray(nutriProfile.languages_spoken) && nutriProfile.languages_spoken.length > 0
                      ? nutriProfile.languages_spoken.join(", ")
                      : "English, Hindi"}
                  </p>
                </div>

                {nutriProfile.professional_bio && (
                  <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Professional Bio
                    </span>
                    <p className="text-xs text-[var(--color-text-strong)] leading-relaxed">
                      {nutriProfile.professional_bio}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleProfessionalSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Professional Title *</label>
                    <input
                      type="text"
                      required
                      value={professionalForm.professional_title}
                      onChange={(e) => setProfessionalForm({ ...professionalForm, professional_title: e.target.value })}
                      placeholder="e.g. Clinical Nutritionist"
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Highest Qualification *</label>
                    <input
                      type="text"
                      required
                      value={professionalForm.qualification}
                      onChange={(e) => setProfessionalForm({ ...professionalForm, qualification: e.target.value })}
                      placeholder="e.g. MSc Clinical Nutrition"
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Registration / License No. *</label>
                    <input
                      type="text"
                      required
                      value={professionalForm.registration_number}
                      onChange={(e) => setProfessionalForm({ ...professionalForm, registration_number: e.target.value })}
                      placeholder="e.g. REG-12345"
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Issuing Authority *</label>
                    <input
                      type="text"
                      required
                      value={professionalForm.issuing_authority}
                      onChange={(e) => setProfessionalForm({ ...professionalForm, issuing_authority: e.target.value })}
                      placeholder="e.g. Medical Council of India"
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Years of Experience</label>
                    <input
                      type="number"
                      min="0"
                      value={professionalForm.years_of_experience}
                      onChange={(e) => setProfessionalForm({ ...professionalForm, years_of_experience: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Current Organization</label>
                    <input
                      type="text"
                      value={professionalForm.current_organization}
                      onChange={(e) => setProfessionalForm({ ...professionalForm, current_organization: e.target.value })}
                      placeholder="e.g. Apollo Hospital"
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Languages Spoken (comma separated)</label>
                    <input
                      type="text"
                      value={professionalForm.languages_spoken}
                      onChange={(e) => setProfessionalForm({ ...professionalForm, languages_spoken: e.target.value })}
                      placeholder="English, Hindi, Marathi..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Professional Bio / Summary</label>
                    <textarea
                      rows={3}
                      value={professionalForm.professional_bio}
                      onChange={(e) => setProfessionalForm({ ...professionalForm, professional_bio: e.target.value })}
                      placeholder="Write a brief professional overview..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingProfessional(false)}
                    className="px-4 py-2 rounded-xl border border-[var(--color-border-default)] text-xs font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text-strong)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfessional}
                    className="px-5 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-98 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingProfessional ? "Saving..." : "Save Professional Info"}</span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>

          {/* ── CARD 3: Clinical Specializations (Step 3) ── */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.25 }}
            className="p-6 sm:p-7 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--color-border-default)]">
              <div>
                <h3 className="text-base font-bold font-[var(--font-primary)] text-[var(--color-text-strong)] flex items-center gap-2">
                  <Sparkles size={18} className="text-[var(--color-primary)]" />
                  3. Clinical Specializations
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Selected areas of dietary practice and clinical expertise.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsEditingSpecializations(!isEditingSpecializations)}
                className="px-3.5 py-1.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] hover:bg-[var(--color-bg-interactive-subtle)] text-xs font-bold text-[var(--color-text-strong)] transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Edit3 size={13} className="text-[var(--color-primary)]" />
                {isEditingSpecializations ? "Cancel" : "Manage Specializations"}
              </button>
            </div>

            {!isEditingSpecializations ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {Array.isArray(nutriProfile.specializations) && nutriProfile.specializations.length > 0 ? (
                  nutriProfile.specializations.map((spec, sIdx) => (
                    <span
                      key={sIdx}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--color-primary-bg-subtle)] text-[var(--color-primary)] border border-[var(--color-border-hover)] flex items-center gap-1.5"
                    >
                      <Check size={12} />
                      <span>{spec}</span>
                    </span>
                  ))
                ) : (
                  <p className="text-xs text-[var(--color-text-muted)] italic">No specializations selected yet.</p>
                )}
              </div>
            ) : (
              <form onSubmit={handleSpecializationsSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {ALL_SPECIALIZATIONS.map((spec, sIdx) => {
                    const isSelected = selectedSpecializations.includes(spec);
                    return (
                      <button
                        type="button"
                        key={sIdx}
                        onClick={() => toggleSpecialization(spec)}
                        className={`p-2.5 rounded-xl border text-xs font-semibold text-left flex items-center justify-between transition-all cursor-pointer ${
                          isSelected
                            ? "border-[var(--color-primary)] bg-[var(--color-primary-bg-subtle)] text-[var(--color-primary)] font-bold shadow-xs"
                            : "border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-[var(--color-text-strong)] hover:border-[var(--color-border-hover)]"
                        }`}
                      >
                        <span>{spec}</span>
                        {isSelected ? (
                          <div className="w-4 h-4 rounded-full bg-[var(--color-primary)] text-white flex items-center justify-center shrink-0">
                            <Check size={10} strokeWidth={3} />
                          </div>
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-[var(--color-border-default)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingSpecializations(false)}
                    className="px-4 py-2 rounded-xl border border-[var(--color-border-default)] text-xs font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text-strong)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSpecializations}
                    className="px-5 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-98 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingSpecializations ? "Saving..." : "Save Specializations"}</span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>

          {/* ── CARD 4: Appointment & Pricing Controls (Step 4) ── */}
          <motion.div
            id="pricing-section"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.32, duration: 0.25 }}
            className="p-6 sm:p-7 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--color-border-default)] flex-wrap gap-2">
              <div>
                <h2 className="text-lg font-bold font-[var(--font-primary)] text-[var(--color-text-strong)] flex items-center gap-2">
                  <DollarSign size={18} className="text-[var(--color-primary)]" />
                  4. Appointment & Pricing Controls
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Manage availability modes, clinic locations, and set appointment rates.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {nutriProfile.nutritionist_type === "inhouse" ? (
                  <span className="px-3 py-1 text-xs font-bold rounded-full bg-slate-100 text-slate-800 border border-slate-200 flex items-center gap-1 shadow-2xs">
                    🏢 Standard Platform Rates
                  </span>
                ) : (
                  <span className="px-3 py-1 text-xs font-bold rounded-full bg-orange-50 text-orange-800 border border-orange-200 flex items-center gap-1">
                    <CheckCircle2 size={12} className="text-orange-600" /> Active Specialist Rates
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setIsEditingAppointment(!isEditingAppointment)}
                  className="px-3.5 py-1.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] hover:bg-[var(--color-bg-interactive-subtle)] text-xs font-bold text-[var(--color-text-strong)] transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Edit3 size={13} className="text-[var(--color-primary)]" />
                  {isEditingAppointment ? "Cancel" : "Edit Pricing"}
                </button>
              </div>
            </div>

            {/* Action Reminder when Expert fees are still ₹0 */}
            {nutriProfile.nutritionist_type === "expert" &&
              !nutriProfile.expert_fixed_pricing_enabled &&
              Number(nutriProfile.online_price || 0) === 0 &&
              Number(nutriProfile.offline_price || 0) === 0 &&
              !isEditingAppointment && (
                <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-300 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-start gap-2.5 text-xs text-amber-950">
                    <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold block">Setup Needed: Configure Your Session Rates &amp; Consultation Modes</span>
                      <span className="text-amber-900/80">
                        Your consultation pricing is currently ₹0. Click <strong>Edit Pricing</strong> to set your Online/In-Clinic fees, clinic address, and pay-at-clinic preference.
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingAppointment(true)}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition cursor-pointer shrink-0"
                  >
                    Set Pricing Now
                  </button>
                </div>
              )}

            {/* Read-Only Display Mode */}
            {!isEditingAppointment ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] flex items-center gap-1.5">
                    <Video size={12} className="text-[var(--color-primary)]" /> Online Appointment
                  </span>
                  <div className="text-sm font-bold text-[var(--color-text-strong)]">
                    {!nutriProfile.is_online_available ? (
                      <span className="text-[var(--color-text-muted)] font-normal">Not Available / Disabled</span>
                    ) : Number(nutriProfile.online_price) > 0 ? (
                      <span>Available (₹{nutriProfile.online_price} / session)</span>
                    ) : (
                      <span className="text-emerald-700">
                        Available (Free / ₹0)
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] flex items-center gap-1.5">
                    <MapPin size={12} className="text-[var(--color-primary)]" /> Offline Appointment
                  </span>
                  <div className="text-sm font-bold text-[var(--color-text-strong)]">
                    {!nutriProfile.is_offline_available ? (
                      <span className="text-[var(--color-text-muted)] font-normal">Not Available / Disabled</span>
                    ) : Number(nutriProfile.offline_price) > 0 ? (
                      <span>Available (₹{nutriProfile.offline_price} / session)</span>
                    ) : (
                      <span className="text-emerald-700">
                        Available (Free / ₹0)
                      </span>
                    )}
                  </div>
                </div>

                {nutriProfile.is_offline_available && (
                  <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] flex items-center gap-1.5">
                      <MapPin size={12} className="text-[var(--color-primary)]" /> Clinic Practice Location
                    </span>
                    <p className="text-xs font-semibold text-[var(--color-text-strong)]">
                      {nutriProfile.offline_location || "No clinic address specified."}
                    </p>
                  </div>
                )}

                <div className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] flex items-center gap-1.5">
                    <CreditCard size={12} className="text-[var(--color-primary)]" /> Offline Payment Settlement Policy
                  </span>
                  <p className="text-xs font-semibold text-[var(--color-text-strong)]">
                    {nutriProfile.offline_payment_required
                      ? "Online upfront payment required to confirm offline slot."
                      : "Pay at Clinic Enabled (Patient can book without immediate payment & pay cash at clinic)."}
                  </p>
                </div>
              </div>
            ) : (
              /* Editable Form Mode */
              <form onSubmit={handleAppointmentSubmit} className="space-y-4">
                {/* Section 1: Practice Consultation Modes */}
                <div className="p-4 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                    <Video size={14} /> Section 1: Practice Consultation Modes
                  </span>
                  <div className="flex flex-col gap-2 text-xs pt-1">
                    <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-[var(--color-text-strong)]">
                      <input
                        type="checkbox"
                        checked={appointmentForm.is_online_available}
                        onChange={(e) => setAppointmentForm({ ...appointmentForm, is_online_available: e.target.checked })}
                        className="accent-[var(--color-primary)] w-4 h-4 rounded"
                      />
                      <span>Online Video Appointment</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-[var(--color-text-strong)]">
                      <input
                        type="checkbox"
                        checked={appointmentForm.is_offline_available}
                        onChange={(e) => setAppointmentForm({ ...appointmentForm, is_offline_available: e.target.checked })}
                        className="accent-[var(--color-primary)] w-4 h-4 rounded"
                      />
                      <span>Offline In-Person Appointment</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-[var(--color-primary)]">
                      <input
                        type="checkbox"
                        checked={appointmentForm.is_online_available && appointmentForm.is_offline_available}
                        onChange={(e) => setAppointmentForm({
                          ...appointmentForm,
                          is_online_available: e.target.checked,
                          is_offline_available: e.target.checked,
                        })}
                        className="accent-[var(--color-primary)] w-4 h-4 rounded"
                      />
                      <span>Yes, Both Online & Offline Modes</span>
                    </label>
                  </div>
                </div>

                {/* Section 2: Consultation Fee Structure */}
                <div className="p-4 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                    <DollarSign size={14} /> Section 2: Consultation Fee Structure (₹)
                  </span>

                  {nutriProfile?.nutritionist_type !== "expert" || nutriProfile?.expert_fixed_pricing_enabled ? (
                    /* In-House OR Enforced Fixed Expert Pricing: Fixed platform rate view (Non-editable) */
                    <div className="p-3.5 rounded-xl bg-orange-50/80 border border-orange-200/80 space-y-3 pt-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 text-[10px] font-black uppercase rounded-md bg-orange-500 text-white tracking-wider">
                          {nutriProfile?.nutritionist_type === "expert"
                            ? "Enforced Expert Fixed Slot Rates"
                            : "Standard In-House Platform Rates"}
                        </span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Centrally managed by administration
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        {appointmentForm.is_online_available && (
                          <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
                            <span className="text-[11px] font-bold text-slate-500 block">Virtual / Online Session</span>
                            <span className="text-lg font-black text-slate-900">
                              ₹{nutriProfile?.nutritionist_type === "expert" ? (nutriProfile?.expert_online_price ?? appointmentForm.online_price ?? 0) : (appointmentForm.online_price || nutriProfile?.online_price || 0)}
                            </span>
                            <span className="text-[10px] text-slate-400 block mt-0.5">Fixed standard platform rate</span>
                          </div>
                        )}
                        {appointmentForm.is_offline_available && (
                          <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
                            <span className="text-[11px] font-bold text-slate-500 block">In-Clinic / Physical Session</span>
                            <span className="text-lg font-black text-slate-900">
                              ₹{nutriProfile?.nutritionist_type === "expert" ? (nutriProfile?.expert_offline_price ?? appointmentForm.offline_price ?? 0) : (appointmentForm.offline_price || nutriProfile?.offline_price || 0)}
                            </span>
                            <span className="text-[10px] text-slate-400 block mt-0.5">Fixed standard platform rate</span>
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 italic">
                        {nutriProfile?.nutritionist_type === "expert"
                          ? "🔒 Fixed Price Slot rates are currently enforced platform-wide. You can still set custom quotes per case on Variable Case Slots."
                          : "🔒 In-House consultation rates are standardized platform-wide. Individual fee edits are disabled for In-House practitioners."}
                      </p>
                    </div>
                  ) : (
                    /* Specialist Expert: Custom pricing inputs */
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {appointmentForm.is_online_available && (
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-[var(--color-text-strong)]">
                            Online Price (₹) *
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={appointmentForm.online_price}
                            onChange={(e) => setAppointmentForm({ ...appointmentForm, online_price: e.target.value })}
                            placeholder="e.g. 500"
                            className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                          />
                        </div>
                      )}

                      {appointmentForm.is_offline_available && (
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-[var(--color-text-strong)]">
                            Offline Price (₹) *
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={appointmentForm.offline_price}
                            onChange={(e) => setAppointmentForm({ ...appointmentForm, offline_price: e.target.value })}
                            placeholder="e.g. 800"
                            className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Section 3: Practice / Clinic Location */}
                {appointmentForm.is_offline_available && (
                  <div className="p-4 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                      <MapPin size={14} /> Section 3: Practice / Clinic Location Address *
                    </span>
                    <textarea
                      rows={2}
                      value={appointmentForm.offline_location}
                      onChange={(e) => setAppointmentForm({ ...appointmentForm, offline_location: e.target.value })}
                      placeholder="Enter full clinic address, landmark, city..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                    />
                  </div>
                )}

                {/* Section 4: Settlement & Pay-at-Clinic Policy */}
                {appointmentForm.is_offline_available && (
                  <div className="p-4 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
                      <ShieldCheck size={14} /> Section 4: Settlement & Pay-at-Clinic Policy
                    </span>
                    <label className="inline-flex items-start gap-2 text-xs font-medium text-[var(--color-text-strong)] cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={!appointmentForm.offline_payment_required}
                        onChange={(e) => setAppointmentForm({ ...appointmentForm, offline_payment_required: !e.target.checked })}
                        className="accent-[var(--color-primary)] w-4 h-4 rounded mt-0.5 shrink-0"
                      />
                      <span>
                        Allow patients to book offline slots without immediate payment (Pay at clinic with cash)
                      </span>
                    </label>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingAppointment(false)}
                    className="px-4 py-2 rounded-xl border border-[var(--color-border-default)] text-xs font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text-strong)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAppointment}
                    className="px-5 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-98 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingAppointment ? "Saving Rates..." : "Save Consultation Rates"}</span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>

          {/* Card 5: Personal Care Packages */}
          <motion.div
            id="packages-section"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="bg-[var(--color-bg-surface)] rounded-2xl border border-[var(--color-border-default)] shadow-sm p-6 sm:p-8 scroll-mt-24"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-[var(--color-border-default)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600">
                  <Package size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[var(--color-text-strong)]">
                    {packagesReadOnly ? "In-House Care Packages" : "Personal Care Packages"}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {packagesReadOnly
                      ? "Static care packages assigned to In-House practitioners (managed by Admin)."
                      : "Create multi-week or monthly coaching packages patients can buy to get assigned to you."}
                  </p>
                </div>
              </div>

              {!packagesReadOnly && (
                <button
                  type="button"
                  onClick={openCreatePackageModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Create Package</span>
                </button>
              )}
            </div>

            {packagesReadOnly && (
              <div className="mb-5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-start gap-2.5">
                <Lock size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-[var(--color-text-default)] leading-relaxed">
                  <span className="font-bold text-[var(--color-text-strong)]">Admin-Managed Static Packages:</span>{" "}
                  As an In-House Nutritionist, your care packages and pricing are centrally configured by the TrackIntake Admin Team.
                </div>
              </div>
            )}

            {loadingPackages ? (
              <div className="py-8 flex justify-center">
                <PulsingDotsLoader text="Loading Care Packages..." />
              </div>
            ) : packages.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-app)]">
                <Package size={28} className="mx-auto text-[var(--color-text-muted)] mb-2" />
                <p className="text-sm font-bold text-[var(--color-text-strong)]">
                  {packagesReadOnly ? "No static In-House packages configured yet" : "No Care Packages Created Yet"}
                </p>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 max-w-md mx-auto">
                  {packagesReadOnly
                    ? "TrackIntake Admin can add static In-House packages from the Admin Settings panel."
                    : "Create your first package (e.g., 1 Month Transformation Plan — ₹8,000) so patients can subscribe and get assigned to you automatically."}
                </p>
                {!packagesReadOnly && (
                  <button
                    type="button"
                    onClick={openCreatePackageModal}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold cursor-pointer hover:bg-[var(--color-primary-hover)] transition-all"
                  >
                    <Plus size={14} /> Create First Package
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {packages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className={`rounded-2xl border p-4 transition-all ${
                      pkg.is_active
                        ? "border-[var(--color-border-default)] bg-[var(--color-bg-app)] hover:border-[var(--color-primary)]/40"
                        : "border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-app)]/60 opacity-75"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-extrabold text-[var(--color-text-strong)]">{pkg.title}</h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              pkg.is_active
                                ? "bg-emerald-500/15 text-emerald-700"
                                : "bg-slate-500/15 text-[var(--color-text-muted)]"
                            }`}
                          >
                            {pkg.is_active ? "Active" : "Paused"}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-[var(--color-text-muted)] mt-0.5">
                          Duration: {pkg.duration_days || 30} Days
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-lg font-black text-[var(--color-primary)]">
                          ₹{Number(pkg.price || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    {pkg.description && (
                      <p className="text-xs text-[var(--color-text-default)] leading-relaxed mb-3 line-clamp-2">
                        {pkg.description}
                      </p>
                    )}

                    {Array.isArray(pkg.features) && pkg.features.length > 0 && (
                      <ul className="space-y-1 mb-3">
                        {pkg.features.slice(0, 4).map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-1.5 text-[11px] text-[var(--color-text-default)]">
                            <CheckCircle2 size={12} className="text-emerald-600 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                        {pkg.features.length > 4 && (
                          <li className="text-[10px] font-semibold text-[var(--color-text-muted)] pl-4">
                            +{pkg.features.length - 4} more included
                          </li>
                        )}
                      </ul>
                    )}

                    {!packagesReadOnly && (
                      <div className="pt-3 border-t border-[var(--color-border-default)] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleTogglePackageActive(pkg)}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-[var(--color-border-default)] text-[var(--color-text-default)] hover:bg-[var(--color-bg-surface)] cursor-pointer transition-all"
                        >
                          {pkg.is_active ? "Pause" : "Activate"}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditPackageModal(pkg)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] hover:bg-[var(--color-primary)]/20 cursor-pointer transition-all"
                          >
                            <Edit3 size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={deletingPkgId === pkg.id}
                            onClick={() => handleDeletePackage(pkg.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 cursor-pointer transition-all disabled:opacity-50"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>

        {/* Right Column: Verification Documents & Security (5 Columns) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* ── CARD 5: Verification Documents (Step 5) ── */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.25 }}
            className="p-6 sm:p-7 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs space-y-4"
          >
            <div className="pb-3 border-b border-[var(--color-border-default)]">
              <h3 className="text-base font-bold font-[var(--font-primary)] text-[var(--color-text-strong)] flex items-center gap-2">
                <FileText size={18} className="text-[var(--color-primary)]" />
                5. Verification Documents
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Uploaded credentials and verified professional documentation.
              </p>
            </div>

            <div className="space-y-3">
              {[
                { label: "Qualification Certificate", key: "qualification_certificate", url: nutriProfile.qualification_certificate },
                { label: "Registration Certificate", key: "registration_certificate", url: nutriProfile.registration_certificate },
                { label: "Government ID Proof", key: "government_id", url: nutriProfile.government_id },
                { label: "Experience Certificate", key: "experience_certificate", url: nutriProfile.experience_certificate },
                { label: "Additional Certifications", key: "additional_certifications", url: nutriProfile.additional_certifications },
              ].map((doc, dIdx) => (
                <div
                  key={dIdx}
                  className="p-3.5 rounded-2xl bg-[var(--color-bg-app)] border border-[var(--color-border-default)] flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-bold text-[var(--color-text-strong)] truncate">{doc.label}</p>
                    <div className="flex items-center gap-2 text-[11px]">
                      {doc.url ? (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 size={12} /> Uploaded
                        </span>
                      ) : (
                        <span className="text-[var(--color-text-muted)]">Not uploaded</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {doc.url && (
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:text-[var(--color-primary)] text-[var(--color-text-strong)] text-xs font-bold transition flex items-center gap-1"
                        title="View Document"
                      >
                        <ExternalLink size={13} />
                        <span className="hidden sm:inline">View</span>
                      </a>
                    )}

                    <label
                      className={`p-2 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-1.5 shadow-xs ${
                        uploadingDoc === doc.key
                          ? "bg-[var(--color-border-default)] text-[var(--color-text-muted)] cursor-not-allowed"
                          : "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
                      }`}
                    >
                      <Upload size={13} />
                      <span>{doc.url ? "Replace" : "Upload"}</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,application/pdf,image/*"
                        disabled={uploadingDoc === doc.key}
                        className="hidden"
                        onChange={(e) => handleFileUpload(doc.key, e.target.files[0])}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* ── CARD 6: Change Password Form ── */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.38, duration: 0.25 }}
            className="p-6 sm:p-7 rounded-3xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-xs space-y-4"
          >
            <div className="pb-3 border-b border-[var(--color-border-default)]">
              <h3 className="text-base font-bold font-[var(--font-primary)] text-[var(--color-text-strong)] flex items-center gap-2">
                <Key size={18} className="text-[var(--color-primary)]" />
                Account Security & Password
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Update your practitioner account password.
              </p>
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
              {/* Old Password */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--color-text-strong)]">Current Password</label>
                <div className="relative">
                  <input
                    type={showOldPassword ? "text" : "password"}
                    required
                    value={passwordData.old_password}
                    onChange={(e) => setPasswordData({ ...passwordData, old_password: e.target.value })}
                    placeholder="Enter current password"
                    className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPassword(!showOldPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-strong)] cursor-pointer"
                  >
                    {showOldPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--color-text-strong)]">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    required
                    value={passwordData.new_password}
                    onChange={(e) => setPasswordData({ ...passwordData, new_password: e.target.value })}
                    placeholder="Min 8 chars, symbols & digits"
                    className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-strong)] cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                {passwordData.new_password && (
                  <div className="pt-1.5 space-y-1">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-[var(--color-text-muted)]">Strength</span>
                      <span className={`font-bold ${strength.text}`}>{strength.label}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--color-border-default)] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${strength.color}`}
                        style={{ width: `${strength.score}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--color-text-strong)]">Confirm New Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    value={passwordData.confirm_password}
                    onChange={(e) => setPasswordData({ ...passwordData, confirm_password: e.target.value })}
                    placeholder="Re-enter new password"
                    className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] focus:ring-2 focus:ring-[var(--color-primary)]/30 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-strong)] cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="w-full py-2.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-sm active:scale-98 disabled:opacity-50"
                >
                  <Lock size={14} />
                  <span>{changingPassword ? "Updating Password..." : "Update Password"}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>

      {/* Create / Edit Care Package Popup Modal */}
      <AnimatePresence>
        {showPackageModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[var(--color-border-default)] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600">
                    <Package size={18} />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-[var(--color-text-strong)]">
                      {editingPackage ? "Edit Care Package" : "Create Care Package"}
                    </h3>
                    <p className="text-[11px] text-[var(--color-text-muted)]">
                      Patients buying this package are automatically assigned to your care list.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPackageModal(false)}
                  className="p-1.5 rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-bg-app)] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSavePackage} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--color-text-strong)]">Package Title *</label>
                  <input
                    type="text"
                    required
                    value={packageForm.title}
                    onChange={(e) => setPackageForm({ ...packageForm, title: e.target.value })}
                    placeholder="e.g. 1 Month Weight Transformation Program"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Duration *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={packageForm.duration_value}
                      onChange={(e) => setPackageForm({ ...packageForm, duration_value: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Unit *</label>
                    <select
                      value={packageForm.duration_unit}
                      onChange={(e) => setPackageForm({ ...packageForm, duration_unit: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30"
                    >
                      <option value="days">Days</option>
                      <option value="weeks">Weeks</option>
                      <option value="months">Months</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[var(--color-text-strong)]">Price (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={packageForm.price}
                      onChange={(e) => setPackageForm({ ...packageForm, price: e.target.value })}
                      placeholder="e.g. 8000"
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--color-text-strong)]">Description</label>
                  <textarea
                    rows={2}
                    value={packageForm.description}
                    onChange={(e) => setPackageForm({ ...packageForm, description: e.target.value })}
                    placeholder="Briefly describe who this package is for and what outcomes to expect..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[var(--color-text-strong)]">Included Features (one per line)</label>
                  <textarea
                    rows={4}
                    value={packageForm.features_text}
                    onChange={(e) => setPackageForm({ ...packageForm, features_text: e.target.value })}
                    placeholder={"Weekly 1-on-1 check-in call\nCustomized Indian meal plan\nDaily WhatsApp/Chat support\nGrocery & recipe guide"}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-app)] text-xs text-[var(--color-text-strong)] outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30"
                  />
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={packageForm.is_active}
                    onChange={(e) => setPackageForm({ ...packageForm, is_active: e.target.checked })}
                    className="w-4 h-4 rounded accent-[var(--color-primary)]"
                  />
                  <span className="text-xs font-semibold text-[var(--color-text-strong)]">
                    Active &amp; visible for patients to purchase
                  </span>
                </label>

                <div className="pt-3 border-t border-[var(--color-border-default)] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowPackageModal(false)}
                    className="px-4 py-2 rounded-xl border border-[var(--color-border-default)] text-xs font-bold text-[var(--color-text-default)] hover:bg-[var(--color-bg-app)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPackage}
                    className="px-5 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {savingPackage ? "Saving..." : editingPackage ? "Update Package" : "Create Package"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NutritionistProfile;
