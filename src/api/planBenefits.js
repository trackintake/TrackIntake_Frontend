export function getPlanBenefits(plan) {
  if (!plan) return [];
  const benefits = [];

  // Nutritionist Practitioner Plan Benefits
  if (plan.plan_type === "nutritionist") {
    if (plan.nutri_ai_diet_allowed) benefits.push("Personalized Diet Plan Builder");
    if (plan.nutri_manual_diet_allowed) benefits.push("Custom Manual Diet Formulations");
    if (plan.nutri_bulk_upload_allowed) benefits.push("Bulk Patient CSV/Excel Import");
    if (plan.nutri_lab_reports_allowed) benefits.push("Lab Reports Tracking & Biomarkers");
    if (plan.nutri_chat_allowed) benefits.push("Direct Real-time Patient Messaging");
    if (plan.nutri_smart_assistant_allowed) benefits.push("Nutro Smart Calorie Assistant");
    if (plan.nutri_online_appointment_allowed) benefits.push("Online Video Consultations");
    if (plan.nutri_offline_appointment_allowed) benefits.push("In-Clinic Consultations");
    if (plan.nutri_export_reports_allowed) benefits.push("Diet Chart PDF & Advanced Analytics Export");
    if (plan.nutri_max_patients > 0) {
      benefits.push(`Up to ${plan.nutri_max_patients} Active Patients`);
    } else if (plan.nutri_max_patients === 0) {
      benefits.push("Unlimited Active Patients");
    }
    if (plan.duration_days) benefits.push(`${plan.duration_days} Days Validity`);
    return benefits;
  }

  // Patient / Member Plan Benefits
  if (plan.ai_diet_allowed) benefits.push("Personalized Diet Plans");
  if (plan.chat_allowed) benefits.push("Chat with Nutritionist");
  if (plan.appointment_allowed) benefits.push("Appointments");
  if (plan.meal_log_allowed) benefits.push("Meal & Macro Logging");
  if (plan.water_intake_allowed) benefits.push("Water Intake Tracker");
  if (plan.weight_tracker_allowed) benefits.push("Weight Progress Tracker");
  if (plan.nutrition_search_allowed) benefits.push("Nutrition Search");

  if (plan.BMI_Calculator_allowed && plan.Fat_Calculator_allowed) {
    benefits.push("BMI & Body Fat Calculators");
  } else if (plan.BMI_Calculator_allowed) {
    benefits.push("BMI Calculator");
  } else if (plan.Fat_Calculator_allowed) {
    benefits.push("Body Fat Calculator");
  }

  if (plan.appointment_allowed) {
    const consults = Math.max(plan.inhouse_consults || 0, plan.expert_consults || 0);
    if (consults === 1) {
      benefits.push("1 Free Consultation with Nutritionist");
    } else if (consults > 1) {
      benefits.push(`${consults} Free Consultations with Nutritionist`);
    } else {
      benefits.push("Unlimited Free Consultations with Nutritionist");
    }
  }

  return benefits;
}

export function getPlanFeatureMatrix(plan) {
  if (!plan) return [];

  if (plan.plan_type === "nutritionist") {
    return getPlanBenefits(plan).map((label) => ({ label, included: true }));
  }

  return [
    { label: "Personalized Diet Plans", included: Boolean(plan.ai_diet_allowed) },
    { label: "Chat with Nutritionist", included: Boolean(plan.chat_allowed) },
    { label: "Appointments", included: Boolean(plan.appointment_allowed) },
    { label: "Meal & Macro Logging", included: Boolean(plan.meal_log_allowed) },
    { label: "Water Intake Tracker", included: Boolean(plan.water_intake_allowed) },
    { label: "Weight Progress Tracker", included: Boolean(plan.weight_tracker_allowed) },
    { label: "Nutrition Search", included: Boolean(plan.nutrition_search_allowed) },
    {
      label: "BMI & Body Fat Calculators",
      included: Boolean(plan.BMI_Calculator_allowed || plan.Fat_Calculator_allowed),
    },
    {
      label: (() => {
        if (!plan.appointment_allowed) return "Free Consultation with Nutritionist";
        const consults = Math.max(plan.inhouse_consults || 0, plan.expert_consults || 0);
        if (consults === 1) return "1 Free Consultation with Nutritionist";
        if (consults > 1) return `${consults} Free Consultations with Nutritionist`;
        return "Unlimited Free Consultations with Nutritionist";
      })(),
      included: Boolean(plan.appointment_allowed),
    },
  ];
}