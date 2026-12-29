import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback } from "react";
import { getPlans, createOrder, activateFreePlan, verifyPayment, getMySubscription, getBillingHistory, extractApiError } from "../../api/subscriptionService";
import { getPublicNutritionistPackages, createPackageOrder } from "../../api/nutritionistApi";
import { getPlanFeatureMatrix } from "../../api/planBenefits";
import FreePlanConfirmModal from "../../components/subscription/FreePlanConfirmModal";
import { useSubscription } from "../../hook/useSubscription";
import { toast } from "react-toastify";
import {
  Sparkles,
  CheckCircle2,
  Clock,
  AlertCircle,
  ShieldCheck,
  Calendar,
  CreditCard,
  History,
  Zap,
  RefreshCw,
  Crown,
  ChevronRight,
  Receipt,
  Check,
  X,
  XCircle,
  Stethoscope,
  Bot,
  MessageSquare,
  Flame,
  ArrowUpRight,
  Package
} from "lucide-react";

const PlansPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isForced = location.state?.forced;

  const [plans, setPlans] = useState([]);
  const [billingHistory, setBillingHistory] = useState([]);
  const [activeTab, setActiveTab] = useState("plans"); // "plans" | "packages" | "billing"
  const [inhousePackages, setInhousePackages] = useState([]);
  const [expertPackages, setExpertPackages] = useState([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [buyingPackageId, setBuyingPackageId] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [currentSub, setCurrentSub] = useState(null);
  const [refreshingSub, setRefreshingSub] = useState(false);
  const [freePlanToConfirm, setFreePlanToConfirm] = useState(null);
  const [activatingFree, setActivatingFree] = useState(false);

  const { subscription, loading: subLoading } = useSubscription();

  // Keep local currentSub state updated with hook or fresh fetch
  useEffect(() => {
    if (subscription) {
      setCurrentSub(subscription);
    }
  }, [subscription]);

  const fetchSubscriptionData = useCallback(async () => {
    try {
      setRefreshingSub(true);
      const data = await getMySubscription();
      setCurrentSub(data);
    } catch (err) {
      console.error("Failed to refresh subscription:", err);
    } finally {
      setRefreshingSub(false);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const history = await getBillingHistory();
      setBillingHistory(Array.isArray(history) ? history : []);
    } catch (err) {
      console.error("Failed to load billing history:", err);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  // Initial data load
  useEffect(() => {
    getPlans()
      .then((data) => setPlans(data.results || data || []))
      .catch((err) => {
        console.error("Failed to load plans:", err);
        toast.error(extractApiError(err, "Could not load plans. Please refresh."));
      });

    setLoadingPackages(true);
    getPublicNutritionistPackages()
      .then((res) => {
        setInhousePackages(res.data?.inhouse_packages || []);
        setExpertPackages(res.data?.expert_packages || []);
      })
      .catch((err) => {
        console.error("Failed to load practitioner packages:", err);
      })
      .finally(() => setLoadingPackages(false));

    fetchHistory();
  }, [fetchHistory]);

  // Auto-redirect back if forced user now has an active plan
  useEffect(() => {
    if (isForced && currentSub?.has_plan && currentSub?.is_active) {
      sessionStorage.removeItem("sub_checked");
      navigate("/dashboard");
    }
  }, [currentSub, navigate, isForced]);

  const handleConfirmFreePlan = async () => {
    if (!freePlanToConfirm) return;
    try {
      setActivatingFree(true);
      await activateFreePlan(freePlanToConfirm.id);
      try {
        sessionStorage.removeItem("user_sub_cache");
        sessionStorage.removeItem("sub_checked");
      } catch {}
      toast.success(`🎉 ${freePlanToConfirm.name} activated successfully!`);
      setFreePlanToConfirm(null);
      await fetchSubscriptionData();
      await fetchHistory();
      try {
        window.dispatchEvent(new Event("subscription_updated"));
      } catch {}
      setActiveTab("billing");
    } catch (err) {
      console.error("Free plan activation failed:", err);
      toast.error(extractApiError(err, "Failed to activate free plan. Please try again."));
    } finally {
      setActivatingFree(false);
    }
  };

  const handleBuy = async (plan) => {
    if (!plan) return;
    if (plan.price <= 0) {
      setFreePlanToConfirm(plan);
      return;
    }
    try {
      setLoadingId(plan.id);
      const order = await createOrder(plan.id);

      const options = {
        key: order.key,
        amount: order.amount,
        currency: "INR",
        order_id: order.order_id,
        name: "TrackIntake",
        description: `${plan.name} Plan Subscription`,
        handler: async (response) => {
          try {
            await verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            sessionStorage.removeItem("sub_checked");
            toast.success("🎉 Plan activated successfully!");
            await fetchSubscriptionData();
            await fetchHistory();
            setActiveTab("billing");
          } catch (verifyErr) {
            console.error("Payment verification error:", verifyErr);
            toast.error(extractApiError(verifyErr, "Payment completed but verification failed. Please contact support."));
          }
        },
        theme: { color: "#ff7a18" },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error("Create order failed:", err);
      toast.error(extractApiError(err, "Failed to initiate payment. Please try again."));
    } finally {
      setLoadingId(null);
    }
  };

  const handleBuyPackage = async (pkg) => {
    if (!pkg) return;
    try {
      setBuyingPackageId(pkg.id);
      const res = await createPackageOrder(pkg.id);
      const order = res.data || {};
      if (order.free_activated) {
        toast.success(`🎉 ${pkg.title} activated! You are now assigned to ${pkg.nutritionist_name || "your nutritionist"}.`);
        await fetchHistory();
        setActiveTab("billing");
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
            toast.success(`🎉 ${pkg.title} purchased! You have been assigned to ${pkg.nutritionist_name || "your nutritionist"}.`);
            await fetchHistory();
            setActiveTab("billing");
          } catch (verifyErr) {
            console.error("Package payment verification error:", verifyErr);
            toast.error(extractApiError(verifyErr, "Payment completed but verification failed. Please contact support."));
          }
        },
        theme: { color: "#ff7a18" },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error("Package checkout failed:", err);
      toast.error(extractApiError(err, "Failed to initiate package checkout."));
    } finally {
      setBuyingPackageId(null);
    }
  };

  const hasActivePlan = currentSub?.has_plan && currentSub?.is_active;
  const remainingDays = currentSub?.remaining_days ?? 0;
  const totalDuration = currentSub?.plan?.duration_days || 90;
  const progressPercent = Math.min(100, Math.max(0, Math.round((remainingDays / (totalDuration || 1)) * 100)));

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50/40 via-white to-gray-50/50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Top Warning if forced to buy */}
        {isForced && (
          <div className="bg-slate-900 border-l-4 border-amber-400 text-slate-100 p-4 rounded-xl shadow-md flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-amber-400 flex-shrink-0" />
            <div>
              <p className="font-bold text-sm text-white">Action Required</p>
              <p className="text-xs text-slate-300">Please choose and activate a subscription plan to access all patient dashboard features.</p>
            </div>
          </div>
        )}

        {/* Header Title Section */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold tracking-wide uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            Membership & Billing
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
            Flexible Plans for Your Health Journey
          </h1>
          <p className="text-base text-gray-600">
            Access personalized diet plans, nutritionist consultations, and comprehensive health logs.
          </p>
        </div>

        {/* ── ACTIVE PLAN BANNER / CARD ── */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
          <div className="p-6 sm:p-8 bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 text-white relative">
            <div className="absolute top-0 right-0 w-80 h-full bg-gradient-to-l from-orange-500/20 to-transparent pointer-events-none" />
            
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-orange-500/20 text-orange-400 border border-orange-500/30">
                    <Crown className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-medium uppercase tracking-wider text-gray-400">Current Subscription</span>
                    <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                      {hasActivePlan ? currentSub?.plan?.name : "No Active Paid Plan"}
                      {hasActivePlan ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-700 text-gray-300">
                          Inactive / Free
                        </span>
                      )}
                    </h2>
                  </div>
                </div>

                {hasActivePlan ? (
                  <p className="text-sm text-gray-300 max-w-xl">
                    Your {currentSub?.plan?.name} plan includes personalized diet plans, meal logs, and direct access to your nutritionist.
                  </p>
                ) : (
                  <p className="text-sm text-gray-300 max-w-xl">
                    You are currently not enrolled in an active membership. Upgrade below to unlock personalized diet plans and consultations.
                  </p>
                )}

                {/* Meta details if active */}
                {hasActivePlan && (
                  <div className="flex flex-wrap items-center gap-4 text-xs text-gray-300 pt-1">
                    {currentSub?.start_date && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        <span>Started: <strong>{new Date(currentSub.start_date).toLocaleDateString()}</strong></span>
                      </div>
                    )}
                    {currentSub?.expires_at && (
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-orange-400" />
                        <span>Expires: <strong>{new Date(currentSub.expires_at).toLocaleDateString()}</strong></span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Remaining Days Metric / Countdown */}
              {hasActivePlan && (
                <div className="bg-gray-800/80 border border-gray-700/60 rounded-2xl p-5 sm:min-w-[280px] space-y-3">
                  <div className="flex justify-between items-end">
                    <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">Plan Validity</span>
                    <span className="text-2xl font-black text-orange-400">{remainingDays} <span className="text-sm font-normal text-gray-300">days left</span></span>
                  </div>
                  
                  {/* Progress Bar */}
                  <div className="w-full bg-gray-700 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-orange-500 to-amber-400 h-full rounded-full transition-all duration-500"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  <div className="pt-2.5 border-t border-gray-700 text-xs">
                    {(() => {
                      const planConsults = Math.max(
                        currentSub?.plan?.inhouse_consults || 0,
                        currentSub?.plan?.expert_consults || 0
                      );
                      const remainingConsults = Math.max(
                        currentSub?.remaining_inhouse ?? 0,
                        currentSub?.remaining_expert ?? 0
                      );
                      return (
                        <div>
                          <span className="text-gray-400 block">Free Consultations with Nutritionist</span>
                          {!currentSub?.plan?.appointment_allowed ? (
                            <strong className="text-gray-300 text-sm block">Not included</strong>
                          ) : planConsults === 0 ? (
                            <>
                              <strong className="text-emerald-400 text-sm block">Unlimited</strong>
                              <span className="text-[10px] text-gray-400">Included in plan</span>
                            </>
                          ) : (
                            <>
                              <strong className="text-white text-sm block">
                                {remainingConsults} remaining
                              </strong>
                              <span className="text-[10px] text-gray-400">
                                {remainingConsults === 0
                                  ? "Quota used (pay per visit)"
                                  : `of ${planConsults} included`}
                              </span>
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── NAVIGATION TABS (Plans vs. Billing History) ── */}
        <div className="flex items-center justify-between border-b border-gray-200">
          <div className="flex gap-4">
            <button
              onClick={() => setActiveTab("plans")}
              className={`pb-3.5 px-2 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === "plans"
                  ? "border-orange-500 text-orange-600"
                  : "border-transparent text-gray-500 hover:text-gray-900"
              }`}
            >
              <Zap className="w-4 h-4" />
              Available Plans
            </button>
            <button
              onClick={() => setActiveTab("packages")}
              className={`pb-3.5 px-2 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === "packages"
                  ? "border-orange-500 text-orange-600"
                  : "border-transparent text-gray-500 hover:text-gray-900"
              }`}
            >
              <Package className="w-4 h-4" />
              Care Packages ({inhousePackages.length + expertPackages.length})
            </button>
            <button
              onClick={() => setActiveTab("billing")}
              className={`pb-3.5 px-2 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                activeTab === "billing"
                  ? "border-orange-500 text-orange-600"
                  : "border-transparent text-gray-500 hover:text-gray-900"
              }`}
            >
              <History className="w-4 h-4" />
              Billing History ({billingHistory.length})
            </button>
          </div>

          <button
            onClick={() => {
              fetchSubscriptionData();
              fetchHistory();
            }}
            disabled={refreshingSub || loadingHistory}
            className="text-xs text-gray-500 hover:text-gray-800 flex items-center gap-1.5 p-1.5 rounded-lg hover:bg-gray-100 transition-all"
            title="Refresh status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingSub || loadingHistory ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* ── TAB 1: AVAILABLE PLANS ── */}
        {activeTab === "plans" && (
          <div className="space-y-8">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {plans.map((plan) => {
                const isCurrentPlan = currentSub?.plan?.id === plan.id && hasActivePlan;
                const isFeatured = plan.name?.toLowerCase().includes("go") || plan.name?.toLowerCase().includes("premium");
                const featureMatrix = getPlanFeatureMatrix(plan);

                return (
                  <div
                    key={plan.id}
                    className={`relative rounded-2xl bg-white transition-all duration-300 flex flex-col justify-between ${
                      isCurrentPlan
                        ? "border-2 border-emerald-500 shadow-md ring-4 ring-emerald-50"
                        : isFeatured
                        ? "border-2 border-orange-500 shadow-lg ring-4 ring-orange-50 -translate-y-1"
                        : "border border-gray-200 shadow-sm hover:shadow-md hover:-translate-y-0.5"
                    }`}
                  >
                    {/* Featured / Current Plan Ribbon */}
                    {isCurrentPlan ? (
                      <div className="absolute -top-3 right-6 bg-emerald-600 text-white text-xs font-bold px-3 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Current Plan
                      </div>
                    ) : isFeatured ? (
                      <div className="absolute -top-3 right-6 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-bold px-3 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        Recommended
                      </div>
                    ) : null}

                    <div className="p-6 sm:p-8 space-y-6">
                      {/* Title & Price */}
                      <div>
                        <h3 className="text-2xl font-bold text-gray-900">{plan.name}</h3>
                        
                        <div className="mt-3 flex items-baseline gap-1.5">
                          <span className="text-4xl font-extrabold text-gray-900">
                            {plan.price === 0 ? "Free" : `₹${plan.price}`}
                          </span>
                          <span className="text-sm font-medium text-gray-500">
                            {plan.price === 0
                              ? ""
                              : plan.duration_days === 30
                              ? "/ month"
                              : plan.duration_days === 90
                              ? "/ 3 months"
                              : plan.duration_days === 180
                              ? "/ 6 months"
                              : plan.duration_days === 365
                              ? "/ year"
                              : plan.duration_days
                              ? `/ ${plan.duration_days} days`
                              : ""}
                          </span>
                        </div>
                      </div>

                      {/* Feature Checklist (Check / Cross) */}
                      <div className="border-t border-gray-100 pt-5">
                        <ul className="space-y-2.5 text-sm">
                          {featureMatrix.map((item, index) => (
                            <li
                              key={index}
                              className={`flex items-center gap-2.5 ${
                                item.included ? "text-gray-800 font-medium" : "text-gray-400"
                              }`}
                            >
                              {item.included ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                              ) : (
                                <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                              )}
                              <span className={item.included ? "" : "line-through"}>{item.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Bottom CTA Button */}
                    <div className="p-6 sm:p-8 pt-0">
                      <button
                        disabled={isCurrentPlan || loadingId === plan.id}
                        onClick={() => handleBuy(plan)}
                        className={`w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2 ${
                          isCurrentPlan
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-not-allowed"
                            : isFeatured
                            ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-md hover:from-orange-600 hover:to-orange-700 hover:shadow-orange-200 hover:shadow-lg"
                            : "bg-gray-900 text-white hover:bg-gray-800 shadow-sm"
                        }`}
                      >
                        {isCurrentPlan ? (
                          <>
                            <Check className="w-4 h-4" />
                            Active on Your Account
                          </>
                        ) : loadingId === plan.id ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Securing Checkout...
                          </>
                        ) : (
                          <>
                            <span>Choose {plan.name}</span>
                            <ArrowUpRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Security Guarantee Banner */}
            <div className="bg-gray-50 rounded-xl border border-gray-200/70 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-600">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <span><strong>100% Secure Payments</strong> processed via Razorpay with 256-bit encryption.</span>
              </div>
              <div className="flex items-center gap-3 font-medium text-gray-500">
                <span>Instant Activation</span>
                <span>•</span>
                <span>UPI / Cards / NetBanking</span>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 2: PRACTITIONER CARE PACKAGES ── */}
        {activeTab === "packages" && (
          <div className="space-y-8">
            {(() => {
              const myPurchasedPackages = billingHistory.filter(
                (b) => b.payment_type === "package" && b.status === "success"
              );
              if (myPurchasedPackages.length === 0) return null;
              return (
                <div className="bg-white rounded-2xl border border-indigo-200/80 shadow-sm p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2">
                        <Package className="w-5 h-5 text-indigo-600" />
                        Your Purchased Care Packages
                      </h3>
                      <p className="text-xs text-gray-500">
                        Active and expired nutritionist packages with validity &amp; expiry dates.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {myPurchasedPackages.map((item) => {
                      const isExpired = item.package_status === "EXPIRED" || (item.remaining_days === 0 && item.end_date);
                      return (
                        <div
                          key={`my-pkg-${item.id}`}
                          className={`p-4 rounded-xl border ${
                            isExpired
                              ? "border-rose-200 bg-rose-50/40"
                              : "border-emerald-200 bg-emerald-50/40"
                          } space-y-2`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-extrabold text-gray-900 truncate">{item.plan_name}</p>
                              <p className="text-xs text-gray-600 font-medium">
                                {item.nutritionist_name || "Clinical Nutritionist"} • {item.duration_days || 30} Days
                              </p>
                            </div>
                            <span
                              className={`shrink-0 text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                isExpired
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {isExpired ? "Expired" : `${item.remaining_days ?? 0}d left`}
                            </span>
                          </div>
                          {item.end_date && (
                            <p className="text-[11px] font-semibold text-gray-700">
                              {isExpired ? "Expired on " : "Valid until "}
                              <span className="font-bold">
                                {new Date(item.end_date + "T00:00:00").toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
            {loadingPackages ? (
              <div className="p-12 text-center text-gray-500 space-y-3 bg-white rounded-2xl border border-gray-200">
                <RefreshCw className="w-7 h-7 text-orange-500 animate-spin mx-auto" />
                <p className="text-sm font-medium">Loading practitioner care packages...</p>
              </div>
            ) : inhousePackages.length === 0 && expertPackages.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-2xl border border-gray-200 space-y-2">
                <Package className="w-8 h-8 text-gray-400 mx-auto" />
                <h3 className="text-base font-bold text-gray-900">No Care Packages Available Yet</h3>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  Nutritionists and TrackIntake Care Team packages will appear here once published.
                </p>
              </div>
            ) : (
              <>
                {inhousePackages.length > 0 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-orange-500" />
                        TrackIntake Care Team Packages
                      </h3>
                      <p className="text-xs text-gray-500">
                        Managed by TrackIntake Clinical Nutritionists — includes dedicated guidance and personalized care.
                      </p>
                    </div>
                    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                      {inhousePackages.map((pkg) => (
                        <div
                          key={`inhouse-${pkg.id}`}
                          className="rounded-2xl bg-white border border-gray-200 shadow-sm hover:shadow-md transition-all p-6 flex flex-col justify-between"
                        >
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 mb-1.5">
                                  Clinical Nutritionist
                                </span>
                                <h4 className="text-lg font-extrabold text-gray-900">{pkg.title}</h4>
                                <p className="text-xs font-semibold text-gray-500">
                                  {pkg.duration_days || 30} Days
                                </p>
                              </div>
                              <span className="text-2xl font-black text-orange-600">
                                ₹{Number(pkg.price || 0).toLocaleString("en-IN")}
                              </span>
                            </div>
                            {pkg.description && (
                              <p className="text-xs text-gray-600 leading-relaxed">{pkg.description}</p>
                            )}
                            {Array.isArray(pkg.features) && pkg.features.length > 0 && (
                              <ul className="space-y-1.5 pt-2 border-t border-gray-100">
                                {pkg.features.map((feat, i) => (
                                  <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                    <span>{feat}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={buyingPackageId === pkg.id}
                            onClick={() => handleBuyPackage(pkg)}
                            className="mt-5 w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                          >
                            {buyingPackageId === pkg.id ? "Processing..." : `Buy Package • ₹${Number(pkg.price || 0).toLocaleString("en-IN")}`}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {expertPackages.length > 0 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
                        <Crown className="w-5 h-5 text-emerald-600" />
                        Specialist Nutritionist Packages
                      </h3>
                      <p className="text-xs text-gray-500">
                        Purchasing a specialist package assigns you directly to that nutritionist for the duration.
                      </p>
                    </div>
                    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                      {expertPackages.map((pkg) => (
                        <div
                          key={`expert-${pkg.id}`}
                          className="rounded-2xl bg-white border border-gray-200 shadow-sm hover:shadow-md transition-all p-6 flex flex-col justify-between"
                        >
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {pkg.nutritionist_name || "Specialist Nutritionist"}
                                  </span>
                                  {pkg.years_of_experience > 0 && (
                                    <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                                      {pkg.years_of_experience}+ yrs exp
                                    </span>
                                  )}
                                </div>
                                <h4 className="text-lg font-extrabold text-gray-900">{pkg.title}</h4>
                                <p className="text-xs font-semibold text-gray-500">
                                  {pkg.duration_days || 30} Days
                                </p>
                              </div>
                              <span className="text-2xl font-black text-emerald-600">
                                ₹{Number(pkg.price || 0).toLocaleString("en-IN")}
                              </span>
                            </div>
                            {pkg.description && (
                              <p className="text-xs text-gray-600 leading-relaxed">{pkg.description}</p>
                            )}
                            {Array.isArray(pkg.features) && pkg.features.length > 0 && (
                              <ul className="space-y-1.5 pt-2 border-t border-gray-100">
                                {pkg.features.map((feat, i) => (
                                  <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                    <span>{feat}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={buyingPackageId === pkg.id}
                            onClick={() => handleBuyPackage(pkg)}
                            className="mt-5 w-full py-2.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                          >
                            {buyingPackageId === pkg.id ? "Processing..." : `Buy Package • ₹${Number(pkg.price || 0).toLocaleString("en-IN")}`}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ── TAB 3: COMPLETE BILLING HISTORY ── */}
        {activeTab === "billing" && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-orange-500" />
                    Transaction & Billing Records
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">All subscriptions and consultation payments associated with your account.</p>
                </div>
                <button
                  onClick={fetchHistory}
                  disabled={loadingHistory}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center gap-1.5 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              {loadingHistory ? (
                <div className="p-12 text-center text-gray-500 space-y-3">
                  <RefreshCw className="w-8 h-8 text-orange-500 animate-spin mx-auto" />
                  <p className="text-sm">Fetching billing records...</p>
                </div>
              ) : billingHistory.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-orange-50 text-orange-500 flex items-center justify-center mx-auto">
                    <History className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-semibold text-gray-900">No Billing History Found</h4>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">
                    You haven't made any purchases yet. When you buy a plan or pay consultation fees, your invoices and receipts will show here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50/75 text-xs font-semibold uppercase tracking-wider text-gray-500 border-b border-gray-100">
                      <tr>
                        <th className="py-3.5 px-6">Plan / Item</th>
                        <th className="py-3.5 px-6">Date & Time</th>
                        <th className="py-3.5 px-6">Amount</th>
                        <th className="py-3.5 px-6">Status</th>
                        <th className="py-3.5 px-6">Payment Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 font-medium">
                      {billingHistory.map((item) => {
                        const isSuccess = item.status === "success";
                        const isPending = item.status === "pending";

                        return (
                          <tr key={item.id} className="hover:bg-gray-50/60 transition-colors">
                            <td className="py-4 px-6 text-gray-900 font-bold flex items-center gap-2">
                              <div className={`p-1.5 rounded-lg ${
                                item.payment_type === "package"
                                  ? "bg-indigo-100 text-indigo-600"
                                  : item.plan_type === "consultation" || item.payment_type === "consultation_fee"
                                  ? "bg-blue-100 text-blue-600"
                                  : "bg-orange-100 text-orange-600"
                              }`}>
                                {item.payment_type === "package" ? <Package className="w-4 h-4" /> : <CreditCard className="w-4 h-4" />}
                              </div>
                              <div>
                                <span>{item.plan_name}</span>
                                {(item.plan_type === "consultation" || item.payment_type === "consultation_fee") && (
                                  <span className="block text-[10px] text-blue-600 font-semibold font-mono">Consultation Fee</span>
                                )}
                                {item.payment_type === "package" && (
                                  <div className="space-y-0.5 mt-0.5">
                                    <span className="block text-[10px] text-indigo-600 font-semibold font-mono">
                                      Care Package • {item.nutritionist_name || "Clinical Nutritionist"} ({item.duration_days || 30}d)
                                    </span>
                                    {item.end_date && (
                                      <span
                                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                          item.package_status === "EXPIRED" || item.remaining_days === 0
                                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                        }`}
                                      >
                                        {item.package_status === "EXPIRED" || item.remaining_days === 0
                                          ? `Expired on ${new Date(item.end_date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                                          : `Valid until ${new Date(item.end_date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} (${item.remaining_days}d left)`}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-6 text-gray-600 text-xs">
                              {item.created_at ? new Date(item.created_at).toLocaleString() : "—"}
                            </td>
                            <td className="py-4 px-6 text-gray-900 font-bold">
                              ₹{item.amount}
                            </td>
                            <td className="py-4 px-6">
                              {isSuccess ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Paid
                                </span>
                              ) : isPending ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-900 border border-indigo-200">
                                  <Clock className="w-3.5 h-3.5 text-indigo-600" />
                                  Pending
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                  <X className="w-3.5 h-3.5 text-rose-600" />
                                  {item.status}
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-6 text-xs text-gray-500 font-mono">
                              {item.razorpay_payment_id || item.razorpay_order_id || "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      <FreePlanConfirmModal
        plan={freePlanToConfirm}
        loading={activatingFree}
        onConfirm={handleConfirmFreePlan}
        onCancel={() => !activatingFree && setFreePlanToConfirm(null)}
      />
    </div>
  );
};

export default PlansPage;