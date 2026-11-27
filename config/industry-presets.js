/**
 * Industry presets.
 *
 * A preset supplies the intake questions and the opening message for a type of
 * business. Add your own by copying a block below — the dashboard and Flow
 * endpoint pick it up automatically. `defaultAmount` is in whole currency
 * units, in the tenant's currency.
 */

const { formatMoney } = require('../utils/money');

const COMMON_SOURCE_QUESTION = {
  id: 'heard_about',
  label: 'How did you hear about us?',
  type: 'RadioButtonsGroup',
  required: false,
  options: [
    { id: 'instagram', title: 'Instagram' },
    { id: 'facebook', title: 'Facebook' },
    { id: 'google', title: 'Google' },
    { id: 'friend', title: 'Friend / Family' },
    { id: 'other', title: 'Other' },
  ],
};

const NAME_QUESTION = {
  id: 'customer_name',
  label: 'Your Full Name',
  type: 'TextInput',
  inputType: 'text',
  required: true,
};

const AGE_QUESTION = {
  id: 'customer_age',
  label: 'Your Age',
  type: 'TextInput',
  inputType: 'number',
  required: true,
};

const GENDER_QUESTION = {
  id: 'customer_gender',
  label: 'Gender',
  type: 'RadioButtonsGroup',
  required: true,
  options: [
    { id: 'female', title: 'Female' },
    { id: 'male', title: 'Male' },
    { id: 'other', title: 'Other' },
  ],
};

function depositLine(amountLabel = 'A fully refundable deposit') {
  return `💰 ${amountLabel} of {{amount}} holds your slot. It is refunded in full when you attend.`;
}

const INDUSTRIES = {
  aesthetic: {
    id: 'aesthetic',
    label: 'Aesthetic & Cosmetology',
    emoji: '✨',
    defaultAmount: 50,
    greeting: `Hi there! ✨ Welcome to {{business_name}}.\n\nWe're glad you're thinking about looking and feeling your best. Booking a consultation takes about a minute.\n\n${depositLine()}`,
    formQuestions: [
      NAME_QUESTION,
      AGE_QUESTION,
      GENDER_QUESTION,
      {
        id: 'concern_area',
        label: 'What is your primary concern?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'skin_brightening', title: 'Skin Brightening / Glow' },
          { id: 'acne_scars', title: 'Acne / Acne Scars' },
          { id: 'anti_aging', title: 'Anti-Aging / Wrinkles' },
          { id: 'pigmentation', title: 'Pigmentation / Dark Spots' },
          { id: 'body_contouring', title: 'Body Contouring / Slimming' },
          { id: 'laser_hair', title: 'Laser Hair Removal' },
          { id: 'injectables', title: 'Fillers / Botox' },
          { id: 'other', title: 'Other' },
        ],
      },
      {
        id: 'previous_treatment',
        label: 'Have you had any aesthetic treatments before?',
        type: 'RadioButtonsGroup',
        required: false,
        options: [
          { id: 'yes', title: 'Yes' },
          { id: 'no', title: 'No, this would be my first time' },
        ],
      },
      COMMON_SOURCE_QUESTION,
    ],
  },

  dental: {
    id: 'dental',
    label: 'Dental Clinic',
    emoji: '🦷',
    defaultAmount: 50,
    greeting: `Hello! 🦷 Welcome to {{business_name}}.\n\nReady to take the first step towards a healthier smile? Book your consultation now.\n\n${depositLine()}`,
    formQuestions: [
      NAME_QUESTION,
      AGE_QUESTION,
      {
        id: 'concern_area',
        label: 'What brings you in?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'braces', title: 'Braces / Aligners' },
          { id: 'teeth_whitening', title: 'Teeth Whitening' },
          { id: 'dental_implants', title: 'Dental Implants' },
          { id: 'root_canal', title: 'Root Canal Treatment' },
          { id: 'tooth_pain', title: 'Tooth Pain / Cavity' },
          { id: 'gum_issues', title: 'Gum Issues / Bleeding' },
          { id: 'smile_makeover', title: 'Smile Makeover / Veneers' },
          { id: 'wisdom_tooth', title: 'Wisdom Tooth' },
          { id: 'general_checkup', title: 'General Check-up' },
          { id: 'other', title: 'Other' },
        ],
      },
      {
        id: 'current_pain',
        label: 'Are you currently experiencing any pain or discomfort?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'yes_severe', title: 'Yes, severe pain' },
          { id: 'yes_mild', title: 'Yes, mild discomfort' },
          { id: 'no', title: 'No pain currently' },
        ],
      },
      COMMON_SOURCE_QUESTION,
    ],
  },

  weight_management: {
    id: 'weight_management',
    label: 'Weight Management',
    emoji: '⚖️',
    defaultAmount: 50,
    greeting: `Hi! ⚖️ Welcome to {{business_name}}.\n\nYour health goals start with a single step. Book a consultation with the team today.\n\n${depositLine()}`,
    formQuestions: [
      NAME_QUESTION,
      AGE_QUESTION,
      GENDER_QUESTION,
      {
        id: 'concern_area',
        label: 'What are you looking for?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'weight_loss', title: 'Weight Loss Program' },
          { id: 'bariatric', title: 'Bariatric Surgery Consultation' },
          { id: 'glp1', title: 'Medication-Assisted Program' },
          { id: 'diet_plan', title: 'Diet & Nutrition Plan' },
          { id: 'post_pregnancy', title: 'Post-Pregnancy Weight Loss' },
          { id: 'metabolic', title: 'Metabolic Health Assessment' },
          { id: 'other', title: 'Other / General Consultation' },
        ],
      },
      {
        id: 'current_bmi',
        label: 'Do you know your approximate BMI?',
        type: 'RadioButtonsGroup',
        required: false,
        options: [
          { id: 'under_25', title: 'Under 25 (Normal)' },
          { id: '25_30', title: '25–30 (Overweight)' },
          { id: '30_35', title: '30–35 (Obese Class I)' },
          { id: '35_plus', title: '35+ (Obese Class II/III)' },
          { id: 'not_sure', title: 'Not Sure' },
        ],
      },
      {
        id: 'medical_conditions',
        label: 'Any existing medical conditions?',
        type: 'RadioButtonsGroup',
        required: false,
        options: [
          { id: 'diabetes', title: 'Diabetes' },
          { id: 'thyroid', title: 'Thyroid Issues' },
          { id: 'pcos', title: 'PCOS' },
          { id: 'bp', title: 'Blood Pressure' },
          { id: 'none', title: 'None' },
          { id: 'other', title: 'Other' },
        ],
      },
      COMMON_SOURCE_QUESTION,
    ],
  },

  hair_restoration: {
    id: 'hair_restoration',
    label: 'Hair Restoration',
    emoji: '💇',
    defaultAmount: 50,
    greeting: `Hello! 💇 Welcome to {{business_name}}.\n\nTake the first step towards a fuller, more confident you. Book a hair assessment with the team.\n\n${depositLine()}`,
    formQuestions: [
      NAME_QUESTION,
      AGE_QUESTION,
      GENDER_QUESTION,
      {
        id: 'concern_area',
        label: 'What is your hair concern?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'hair_loss', title: 'Hair Loss / Thinning' },
          { id: 'receding', title: 'Receding Hairline' },
          { id: 'bald_patch', title: 'Bald Patches / Alopecia' },
          { id: 'hair_transplant', title: 'Hair Transplant Consultation' },
          { id: 'prp', title: 'PRP / GFC Therapy' },
          { id: 'dandruff', title: 'Dandruff / Scalp Issues' },
          { id: 'other', title: 'Other' },
        ],
      },
      {
        id: 'duration',
        label: 'How long have you been experiencing this?',
        type: 'RadioButtonsGroup',
        required: false,
        options: [
          { id: 'less_6m', title: 'Less than 6 months' },
          { id: '6m_1y', title: '6 months – 1 year' },
          { id: '1y_3y', title: '1–3 years' },
          { id: 'more_3y', title: 'More than 3 years' },
        ],
      },
      COMMON_SOURCE_QUESTION,
    ],
  },

  wellness: {
    id: 'wellness',
    label: 'Wellness & Spa',
    emoji: '🧘',
    defaultAmount: 50,
    greeting: `Hello! 🧘 Welcome to {{business_name}}.\n\nYour wellness journey begins here. Book a consultation and we'll find the right starting point for you.\n\n${depositLine()}`,
    formQuestions: [
      NAME_QUESTION,
      AGE_QUESTION,
      GENDER_QUESTION,
      {
        id: 'concern_area',
        label: 'What are you looking for?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'general_wellness', title: 'General Wellness Check-up' },
          { id: 'stress', title: 'Stress / Anxiety Management' },
          { id: 'sleep', title: 'Sleep Issues' },
          { id: 'iv_therapy', title: 'IV Infusion / Drip Therapy' },
          { id: 'traditional', title: 'Ayurvedic / Traditional Consultation' },
          { id: 'hormone', title: 'Hormone / Thyroid Check' },
          { id: 'detox', title: 'Detox Program' },
          { id: 'other', title: 'Other' },
        ],
      },
      COMMON_SOURCE_QUESTION,
    ],
  },

  fertility: {
    id: 'fertility',
    label: 'Fertility & IVF',
    emoji: '🤱',
    defaultAmount: 100,
    greeting: `Hello! 🤱 Welcome to {{business_name}}.\n\nWe understand how important this journey is. Book a confidential consultation with the team.\n\n${depositLine()}`,
    formQuestions: [
      NAME_QUESTION,
      AGE_QUESTION,
      {
        id: 'customer_gender',
        label: 'Who is the consultation for?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'female', title: 'Female Partner' },
          { id: 'male', title: 'Male Partner' },
          { id: 'couple', title: 'Both Partners (Couple)' },
        ],
      },
      {
        id: 'concern_area',
        label: 'What are you exploring?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'first_consult', title: 'First-Time Consultation' },
          { id: 'ivf', title: 'IVF Treatment' },
          { id: 'iui', title: 'IUI Treatment' },
          { id: 'egg_freezing', title: 'Egg Freezing' },
          { id: 'male_fertility', title: 'Male Fertility Assessment' },
          { id: 'pcos_endo', title: 'PCOS / Endometriosis' },
          { id: 'second_opinion', title: 'Second Opinion' },
          { id: 'other', title: 'Other' },
        ],
      },
      {
        id: 'trying_duration',
        label: 'How long have you been trying to conceive?',
        type: 'RadioButtonsGroup',
        required: false,
        options: [
          { id: 'less_1y', title: 'Less than 1 year' },
          { id: '1y_2y', title: '1–2 years' },
          { id: '2y_5y', title: '2–5 years' },
          { id: 'more_5y', title: 'More than 5 years' },
          { id: 'not_applicable', title: 'Not Applicable' },
        ],
      },
      COMMON_SOURCE_QUESTION,
    ],
  },

  mental_health: {
    id: 'mental_health',
    label: 'Mental Health',
    emoji: '🧠',
    defaultAmount: 50,
    greeting: `Hello! 🧠 Welcome to {{business_name}}.\n\nTaking the first step is the bravest part. Book a confidential session with the team.\n\n${depositLine("A refundable deposit")}`,
    formQuestions: [
      {
        id: 'customer_name',
        label: 'Your Name (or Preferred Name)',
        type: 'TextInput',
        inputType: 'text',
        required: true,
      },
      AGE_QUESTION,
      {
        id: 'session_type',
        label: 'What type of session are you looking for?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'therapy', title: 'Therapy / Counselling' },
          { id: 'psychiatry', title: 'Psychiatry Consultation' },
          { id: 'couples', title: 'Couples Therapy' },
          { id: 'child', title: 'Child / Adolescent Therapy' },
          { id: 'assessment', title: 'Psychological Assessment' },
          { id: 'not_sure', title: 'Not Sure — Need Guidance' },
        ],
      },
      {
        id: 'concern_area',
        label: 'Primary concern (optional — you can discuss in session)',
        type: 'RadioButtonsGroup',
        required: false,
        options: [
          { id: 'anxiety', title: 'Anxiety' },
          { id: 'depression', title: 'Depression' },
          { id: 'stress', title: 'Stress / Burnout' },
          { id: 'relationships', title: 'Relationship Issues' },
          { id: 'sleep', title: 'Sleep Problems' },
          { id: 'self_esteem', title: 'Self-Esteem' },
          { id: 'grief', title: 'Grief / Loss' },
          { id: 'other', title: 'Prefer Not to Say' },
        ],
      },
      COMMON_SOURCE_QUESTION,
    ],
  },

  salon: {
    id: 'salon',
    label: 'Salon & Barbershop',
    emoji: '💈',
    defaultAmount: 25,
    greeting: `Hi! 💈 Welcome to {{business_name}}.\n\nPick a time that suits you and we'll take it from there.\n\n${depositLine()}`,
    formQuestions: [
      NAME_QUESTION,
      {
        id: 'concern_area',
        label: 'What are you booking for?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'cut', title: 'Cut & Style' },
          { id: 'colour', title: 'Colour' },
          { id: 'treatment', title: 'Treatment' },
          { id: 'bridal', title: 'Event / Bridal' },
          { id: 'other', title: 'Other' },
        ],
      },
      {
        id: 'preferred_stylist',
        label: 'Do you have a preferred stylist?',
        type: 'TextInput',
        inputType: 'text',
        required: false,
      },
      COMMON_SOURCE_QUESTION,
    ],
  },

  fitness: {
    id: 'fitness',
    label: 'Fitness & Personal Training',
    emoji: '🏋️',
    defaultAmount: 25,
    greeting: `Hey! 🏋️ Welcome to {{business_name}}.\n\nBook a free intro session and we'll build a plan around your goals.\n\n${depositLine()}`,
    formQuestions: [
      NAME_QUESTION,
      AGE_QUESTION,
      {
        id: 'concern_area',
        label: 'What is your main goal?',
        type: 'RadioButtonsGroup',
        required: true,
        options: [
          { id: 'fat_loss', title: 'Fat Loss' },
          { id: 'strength', title: 'Strength & Muscle' },
          { id: 'mobility', title: 'Mobility / Rehab' },
          { id: 'endurance', title: 'Endurance' },
          { id: 'general', title: 'General Fitness' },
        ],
      },
      {
        id: 'experience',
        label: 'How much training experience do you have?',
        type: 'RadioButtonsGroup',
        required: false,
        options: [
          { id: 'none', title: 'None' },
          { id: 'some', title: 'Some' },
          { id: 'regular', title: 'Train regularly' },
        ],
      },
      COMMON_SOURCE_QUESTION,
    ],
  },

  tutoring: {
    id: 'tutoring',
    label: 'Tutoring & Coaching',
    emoji: '📚',
    defaultAmount: 25,
    greeting: `Hello! 📚 Welcome to {{business_name}}.\n\nBook a free assessment and we'll suggest a plan that fits.\n\n${depositLine()}`,
    formQuestions: [
      NAME_QUESTION,
      {
        id: 'student_age',
        label: 'How old is the student?',
        type: 'TextInput',
        inputType: 'number',
        required: true,
      },
      {
        id: 'subject',
        label: 'Which subject or exam?',
        type: 'TextInput',
        inputType: 'text',
        required: true,
      },
      {
        id: 'goal',
        label: 'What are you hoping to improve?',
        type: 'RadioButtonsGroup',
        required: false,
        options: [
          { id: 'grades', title: 'Grades' },
          { id: 'exam', title: 'Exam preparation' },
          { id: 'confidence', title: 'Confidence' },
          { id: 'other', title: 'Other' },
        ],
      },
      COMMON_SOURCE_QUESTION,
    ],
  },
};

/**
 * Get a preset by industry id, falling back to the generic aesthetic preset.
 */
function getIndustryPreset(industryId) {
  return INDUSTRIES[industryId] || INDUSTRIES.aesthetic;
}

/**
 * List presets for the dashboard selector.
 */
function getAllIndustries() {
  return Object.values(INDUSTRIES).map((preset) => ({
    id: preset.id,
    label: preset.label,
    emoji: preset.emoji,
    defaultAmount: preset.defaultAmount,
    // The greeting is a template, not prose: the dashboard interpolates it.
    greeting: preset.greeting,
    formQuestions: preset.formQuestions,
  }));
}

/**
 * Build the opening message with the tenant's business name and formatted deposit.
 */
function buildGreeting(tenant) {
  const preset = getIndustryPreset(tenant?.industry);
  const amount = tenant?.booking_amount || preset.defaultAmount;
  const currency = tenant?.booking_currency || 'USD';
  return preset.greeting
    .replace(/\{\{business_name\}\}/g, tenant?.business_name || 'us')
    .replace(/\{\{amount\}\}/g, formatMoney(amount, currency));
}

module.exports = {
  INDUSTRIES,
  COMMON_SOURCE_QUESTION,
  getIndustryPreset,
  getAllIndustries,
  buildGreeting,
};
