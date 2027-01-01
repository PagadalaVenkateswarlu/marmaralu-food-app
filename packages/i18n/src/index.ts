import { createInstance } from 'i18next';
import type { OrderStatus } from '@maramaralu/domain';
import { bengaliLocale, odiaLocale } from './partial-locales.ts';
import type { PartialLocaleDictionary } from './partial-locales.ts';
export * from './speech.ts';

export const SUPPORTED_LOCALES = ['te', 'en', 'hi', 'or', 'bn'] as const;
export type LocaleCode = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: LocaleCode = 'te';
export const PREFERRED_LOCALE_STORAGE_KEY = 'maramaralu.preferred-locale';

export const localeMetadata = {
  te: { nativeName: 'తెలుగు', intlLocale: 'te-IN' },
  en: { nativeName: 'English', intlLocale: 'en-IN' },
  hi: { nativeName: 'हिन्दी', intlLocale: 'hi-IN' },
  or: { nativeName: 'ଓଡ଼ିଆ', intlLocale: 'or-IN' },
  bn: { nativeName: 'বাংলা', intlLocale: 'bn-IN' },
} as const satisfies Record<LocaleCode, { nativeName: string; intlLocale: string }>;

export interface LocaleDictionary {
  app: {
    customerOrdering: string;
    welcome: string;
    storefrontHeadline: string;
    storefrontDescription: string;
    imageUseNote: string;
  };
  navigation: {
    home: string;
    settings: string;
    designSystem: string;
  };
  language: {
    choose: string;
    label: string;
    help: string;
    savedOnDevice: string;
    profileNotConnected: string;
    profileConnected: string;
    profileSyncFailed: string;
    saveFailed: string;
    selected: string;
  };
  actions: {
    continue: string;
    viewDetails: string;
    backToStart: string;
    viewDesignSystem: string;
    save: string;
    retry: string;
    confirm: string;
    cancel: string;
    unavailable: string;
  };
  fields: {
    productName: string;
    phoneNumber: string;
    quantity: string;
    pickupWindow: string;
    pickupDate: string;
    pickupStartTime: string;
    pickupEndTime: string;
  };
  validation: {
    required: string;
    phoneNumber: string;
    generic: string;
  };
  help: {
    productName: string;
    phoneNumber: string;
    pickupWindow: string;
    language: string;
  };
  orderStatus: Record<OrderStatus, string>;
  accessibility: {
    languageSelector: string;
    countryCodeSelector: string;
    themeSelector: string;
    increaseQuantity: string;
    decreaseQuantity: string;
    retry: string;
    navigation: string;
  };
  audio: {
    readAloud: string;
    stopReading: string;
    unavailable: string;
  };
  settings: {
    title: string;
    description: string;
    theme: string;
    lightTheme: string;
    spiceTheme: string;
    darkTheme: string;
    themeSaveFailed: string;
    voiceGuidance: string;
    voiceGuidanceEnabled: string;
    voiceGuidanceDisabled: string;
  };
  auth: {
    title: string;
    customerSignIn: string;
    staffSignIn: string;
    phoneOtp: string;
    emailPassword: string;
    sendCode: string;
    verifyCode: string;
    verificationCode: string;
    codeSent: string;
    email: string;
    password: string;
    showPassword: string;
    hidePassword: string;
    signIn: string;
    createAccount: string;
    dontHaveAccount: string;
    alreadyHaveAccount: string;
    or: string;
    socialSignInOrSignUp: string;
    continueWithProvider: string;
    signupAccessNote: string;
    phoneVerificationRequired: string;
    phoneVerified: string;
    confirmPassword: string;
    accountCreated: string;
    passwordMismatch: string;
    passwordTooShort: string;
    recoverPassword: string;
    recoverySent: string;
    onboardingTitle: string;
    fullName: string;
    addressOptional: string;
    addressLine1: string;
    addressLine2: string;
    locality: string;
    city: string;
    state: string;
    postalCode: string;
    deliveryNotes: string;
    saveProfile: string;
    signOut: string;
    signOutFailed: string;
    profileSaved: string;
    inviteOnly: string;
    invitePending: string;
    shopAddressUnavailable: string;
    customerAccount: string;
    staffDashboard: string;
    ownerDashboard: string;
    updatePassword: string;
    loading: string;
  };
  tenant: {
    shopLabel: string;
    chooseShop: string;
    applyForOwnership: string;
    storeName: string;
    storeCity: string;
    supportPhone: string;
    submitApplication: string;
    applicationSubmitted: string;
    applicationPending: string;
    applicationApproved: string;
    applicationRejected: string;
    acceptInvitation: string;
    invitationAccepted: string;
    pickupEnabled: string;
    openingTime: string;
    closingTime: string;
    pickupDays: string;
    pickupWindowMinutes: string;
    minimumAdvanceNotice: string;
    timezone: string;
    shopSettings: string;
  };
  dashboard: {
    title: string;
    overviewBannerTitle: string;
    overviewBannerDescription: string;
    paidSalesToday: string;
    requestedOrders: string;
    activeOrders: string;
    readyOrders: string;
    lowStockProducts: string;
    unpaidOrders: string;
    recentOrders: string;
    pickupSchedule: string;
    inventorySummary: string;
    quickActions: string;
    staffAdministration: string;
    staffNoPermissions: string;
    staffNoDashboardAccess: string;
    noRecentOrders: string;
    noPickupSchedule: string;
    accessDenied: string;
    notifications: string;
    signInForNotifications: string;
    markAllRead: string;
    noNotifications: string;
    translationUnavailable: string;
  };
  catalog: {
    title: string;
    refresh: string;
    search: string;
    searchHelp: string;
    allCategories: string;
    noProducts: string;
    noProductsHelp: string;
    loading: string;
    errorTitle: string;
    retry: string;
    previousPage: string;
    nextPage: string;
    page: string;
    viewProduct: string;
    productDetails: string;
    chooseUnit: string;
    quantity: string;
    estimatedTotal: string;
    availabilityEstimate: string;
    imageUnavailable: string;
    minimumOrder: string;
    maximumOrder: string;
    notFound: string;
    shopNotConfigured: string;
    baseUnit: {
      gram: string;
      piece: string;
    };
    status: {
      available: string;
      lowStock: string;
      outOfStock: string;
      untracked: string;
      unknown: string;
    };
  };
  orderRequest: {
    addToOrder: string;
    adding: string;
    title: string;
    loading: string;
    empty: string;
    emptyHelp: string;
    browseProducts: string;
    removeItem: string;
    pickupDate: string;
    pickupWindow: string;
    chooseDate: string;
    chooseWindow: string;
    noWindows: string;
    customerNote: string;
    customerNoteOptional: string;
    items: string;
    estimatedTotal: string;
    estimateUnavailable: string;
    confirmedTotal: string;
    submit: string;
    submitting: string;
    schedulingUnavailable: string;
    unavailableProduct: string;
    invalidQuantity: string;
    submissionError: string;
    confirmationTitle: string;
    orderReference: string;
    tracking: string;
    trackOrder: string;
    notFound: string;
    pickupDetails: string;
  };
  customerProfile: {
    title: string;
    profile: string;
    saveProfile: string;
    saving: string;
    profileSaved: string;
    profileFailed: string;
    phoneVerified: string;
    phoneUnverified: string;
    addresses: string;
    addAddress: string;
    editAddress: string;
    addressLabel: string;
    addressLine1: string;
    addressLine2: string;
    locality: string;
    city: string;
    state: string;
    postalCode: string;
    deliveryNotes: string;
    defaultAddress: string;
    makeDefault: string;
    saveAddress: string;
    deleteAddress: string;
    noAddresses: string;
    addressSaved: string;
    addressDeleted: string;
    orderHistory: string;
    noOrders: string;
    reorder: string;
    reorderConfirm: string;
    support: string;
    contactShop: string;
    supportUnavailable: string;
    customerSearch: string;
    customerSearchHelp: string;
    searchCustomers: string;
    noCustomers: string;
    verifiedPhone: string;
    unverifiedPhone: string;
    internalNotes: string;
    addNote: string;
    notePlaceholder: string;
    noteSaved: string;
    noNotes: string;
    ordersUnavailable: string;
    paymentsUnavailable: string;
    paymentSummary: string;
    paid: string;
    due: string;
    customerNotFound: string;
    loading: string;
    loadError: string;
    retry: string;
  };
  orderManagement: {
    title: string;
    description: string;
    loading: string;
    loadError: string;
    retry: string;
    shopNotConfigured: string;
    refresh: string;
    pickupDate: string;
    status: string;
    allStatuses: string;
    applyFilters: string;
    moreActions: string;
    empty: string;
    emptyDescription: string;
    orderReference: string;
    customer: string;
    items: string;
    pickup: string;
    total: string;
    stockAvailability: string;
    requestedQuantity: string;
    availableQuantity: string;
    notTracked: string;
    accept: string;
    reject: string;
    prepare: string;
    markReady: string;
    collect: string;
    cancelOrder: string;
    reasonForChange: string;
    reasonRequired: string;
    confirmTitle: string;
    confirmDescription: string;
    confirmAction: string;
    dismiss: string;
    transitionFailed: string;
    retryAction: string;
    transitionSucceeded: string;
  };
  fulfilment: {
    title: string;
    description: string;
    search: string;
    searchHelp: string;
    noPermissionOrders: string;
    noPermissionCustomers: string;
    noManageOrders: string;
    noManagePayments: string;
    verifyItems: string;
    partialCollectionUnsupported: string;
    collectAll: string;
    collectionSucceeded: string;
    timeline: string;
    readyAt: string;
    receipt: string;
    printReceipt: string;
    shareReceipt: string;
    receiptTitle: string;
    paymentSummary: string;
    paidSoFar: string;
    balanceDue: string;
    noPayments: string;
    paymentAccessUnavailable: string;
    recordPayment: string;
    amount: string;
    method: string;
    status: string;
    reference: string;
    referenceOptional: string;
    savePayment: string;
    savingPayment: string;
    paymentSaved: string;
    paymentFailed: string;
    cash: string;
    upi: string;
    other: string;
    pending: string;
    completed: string;
    failed: string;
    refunded: string;
    partially_refunded: string;
  };
  payments: {
    title: string;
    description: string;
    loading: string;
    errorTitle: string;
    retry: string;
    refresh: string;
    live: string;
    reconnecting: string;
    lastUpdated: string;
    searchActivity: string;
    searchActivityPlaceholder: string;
    filterActivity: string;
    allActivity: string;
    paymentsOnly: string;
    adjustmentsOnly: string;
    noMatchingEntries: string;
    noMatchingEntriesDescription: string;
    empty: string;
    activity: string;
    activityLimit: string;
    collectedPaise: string;
    cashCollectedPaise: string;
    upiCollectedPaise: string;
    otherCollectedPaise: string;
    refundedPaise: string;
    correctionCreditsPaise: string;
    correctionDebitsPaise: string;
    netCollectedPaise: string;
    completedPaymentCount: string;
    customer: string;
    order: string;
    paidAt: string;
    recordedAt: string;
    recordedBy: string;
    reference: string;
    note: string;
    adjustmentNote: string;
    addAdjustment: string;
    saveAdjustment: string;
    savingAdjustment: string;
    adjustmentSaved: string;
    adjustmentFailed: string;
    adjustmentType: string;
    direction: string;
    amount: string;
    method: string;
    refund: string;
    correction: string;
    debit: string;
    credit: string;
    reason: string;
    noEntries: string;
    revenueTiming: string;
    state: {
      unpaid: string;
      partially_paid: string;
      paid: string;
      partially_refunded: string;
      refunded: string;
    };
  };
  finances: {
    title: string;
    description: string;
    loading: string;
    errorTitle: string;
    retry: string;
    refresh: string;
    accessDenied: string;
    purchaseTitle: string;
    purchaseDescription: string;
    supplier: string;
    purchaseDate: string;
    invoiceReference: string;
    note: string;
    product: string;
    unit: string;
    quantity: string;
    unitCost: string;
    unitCostHelp: string;
    addItem: string;
    removeItem: string;
    saveDraft: string;
    savingDraft: string;
    draftSaved: string;
    receiveStock: string;
    receivingStock: string;
    purchaseReceived: string;
    cancelDraft: string;
    purchaseCancelled: string;
    purchaseList: string;
    noPurchases: string;
    draft: string;
    received: string;
    cancelled: string;
    expensesTitle: string;
    expenseTitle: string;
    category: string;
    rent: string;
    utilities: string;
    transport: string;
    supplies: string;
    wages: string;
    otherCategory: string;
    amount: string;
    expenseDate: string;
    method: string;
    cash: string;
    upi: string;
    other: string;
    receipt: string;
    receiptOptional: string;
    receiptHelp: string;
    saveExpense: string;
    savingExpense: string;
    expenseSaved: string;
    receiptUploadFailed: string;
    retryReceipt: string;
    viewReceipt: string;
    noExpenses: string;
    recordedBy: string;
    reportsTitle: string;
    today: string;
    week: string;
    month: string;
    year: string;
    custom: string;
    startDate: string;
    lastIncludedDate: string;
    exclusiveEndHelp: string;
    runReport: string;
    runningReport: string;
    exportCsv: string;
    generatedAt: string;
    orderCount: string;
    salesRevenue: string;
    collected: string;
    cashCollected: string;
    upiCollected: string;
    otherCollected: string;
    refunds: string;
    netSales: string;
    outstanding: string;
    stockPurchases: string;
    operatingExpenses: string;
    estimatedCogs: string;
    estimatedGrossProfit: string;
    estimatedNetProfit: string;
    profitUnavailable: string;
    profitEstimateNote: string;
    costCoverageRecorded: string;
    costCoverageIncomplete: string;
    productSales: string;
    productName: string;
    quantitySold: string;
    salesAmount: string;
    emptyReport: string;
  };
  inventory: {
    title: string;
    description: string;
    loading: string;
    errorTitle: string;
    retry: string;
    shopNotConfigured: string;
    accessDenied: string;
    refresh: string;
    search: string;
    searchHelp: string;
    allCategories: string;
    lowStockOnly: string;
    lowStockAlerts: string;
    noProducts: string;
    notRecorded: string;
    notTracked: string;
    onHand: string;
    reserved: string;
    available: string;
    lowStockThreshold: string;
    lowStock: string;
    archived: string;
    editProduct: string;
    newProduct: string;
    archiveProduct: string;
    archiveConfirmation: string;
    archiveConfirmed: string;
    productName: string;
    descriptionField: string;
    category: string;
    baseUnit: string;
    minimumOrder: string;
    maximumOrder: string;
    stockTracked: string;
    sellingUnits: string;
    unitCode: string;
    unitName: string;
    baseQuantityPerUnit: string;
    priceRupees: string;
    active: string;
    addUnit: string;
    saveProduct: string;
    savingProduct: string;
    productSaved: string;
    productSaveError: string;
    stockMovement: string;
    chooseProduct: string;
    chooseUnit: string;
    quantity: string;
    direction: string;
    stockIn: string;
    stockOut: string;
    reason: string;
    adjustment: string;
    waste: string;
    damage: string;
    correction: string;
    purchase: string;
    sale: string;
    return: string;
    orderReservation: string;
    orderRelease: string;
    supplier: string;
    unitCostRupeesPerBase: string;
    unitCostHelp: string;
    note: string;
    recordMovement: string;
    receivePurchase: string;
    savingMovement: string;
    movementSaved: string;
    purchaseReceived: string;
    movementFailed: string;
    purchaseFailed: string;
    history: string;
    emptyHistory: string;
    actorUnknown: string;
  };
  demo: {
    title: string;
    workspaceTitle: string;
    customerArea: string;
    storeArea: string;
    whatsappContact: string;
    whatsappNotConfigured: string;
    pages: {
      storefront: { title: string; description: string };
      cart: { title: string; description: string };
      myOrders: { title: string; description: string };
      overview: { title: string; description: string };
      orders: { title: string; description: string };
      inventory: { title: string; description: string };
      customers: { title: string; description: string };
      feedback: { title: string; description: string };
      payments: { title: string; description: string };
      reports: { title: string; description: string };
      staff: { title: string; description: string };
      settings: { title: string; description: string };
    };
    openWorkspace: string;
    previewLabel: string;
    paymentMethods: string;
    paymentMethodHint: string;
    paymentSnapshot: string;
    paymentSnapshotHint: string;
    paidOrderCount: string;
    openPaymentCount: string;
    metricsSummary: string;
    businessTimeZone: string;
    statsRange: string;
    rangeToday: string;
    rangeYesterday: string;
    range3Days: string;
    range7Days: string;
    range14Days: string;
    range30Days: string;
    range90Days: string;
    range1Year: string;
    range2Years: string;
    rangeCustom: string;
    orderCalendar: string;
    previousMonth: string;
    nextMonth: string;
    noOrdersOnDate: string;
    footerShop: string;
    footerManage: string;
    footerFollowUs: string;
    dateFrom: string;
    dateTo: string;
    paidSales: string;
    totalSales: string;
    totalOrders: string;
    totalSpent: string;
    rangeError: string;
    noSalesInRange: string;
    noOrdersInRange: string;
    preferenceSaveFailed: string;
    storeName: string;
    settingsIntro: string;
    settingsPreferences: string;
    storeProfile: string;
    storeProfileDescription: string;
    previewWorkspace: string;
    sampleOrders: string;
    storeNameSaved: string;
    ordersCount: string;
    staffActive: string;
    staffInactive: string;
    activateStaff: string;
    deactivateStaff: string;
    feedback: string;
    customerFeedback: string;
    downloadApp: string;
    downloadOn: string;
    getItOn: string;
    mobileAppComingSoon: string;
    mobileAppUnavailable: string;
    averageRating: string;
    reviewCount: string;
    ratingBreakdown: string;
    ratingPrompt: string;
    ratingChoice: string;
    writeFeedback: string;
    feedbackAbout: string;
    storeFeedback: string;
    feedbackName: string;
    feedbackComment: string;
    feedbackCommentPlaceholder: string;
    submitFeedback: string;
    feedbackSubmitted: string;
    feedbackGuest: string;
    recentFeedback: string;
    markReviewed: string;
    markUnreviewed: string;
    feedbackStatusNew: string;
    feedbackStatusReviewed: string;
    noFeedback: string;
    intro: string;
    previewNotice: string;
    sectionTokens: string;
    sectionButtons: string;
    sectionInputs: string;
    sectionProductStatus: string;
    sectionPickup: string;
    sectionStates: string;
    tokenPrimary: string;
    tokenAccent: string;
    tokenSurface: string;
    tokenBackground: string;
    tokenError: string;
    tokenBodyHelp: string;
    primaryButtonNotice: string;
    secondaryButtonNotice: string;
    removeSample: string;
    unavailableHelp: string;
    ready: string;
    attention: string;
    productPlaceholder: string;
    sampleProductName: string;
    sampleProductDescription: string;
    priceExample: string;
    photoPlaceholder: string;
    photoPlaceholderAlt: string;
    sampleQuantity: string;
    packUnit: string;
    previewAvailability: string;
    pendingStatus: string;
    failedStatus: string;
    unknownStatus: string;
    loadingLabel: string;
    emptyTitle: string;
    emptyDescription: string;
    emptyAction: string;
    errorTitle: string;
    errorMessage: string;
    retryNotice: string;
    emptyActionNotice: string;
    dialogTitle: string;
    dialogDescription: string;
    dialogConfirm: string;
    dialogNotice: string;
  };
}

const te: LocaleDictionary = {
  app: {
    customerOrdering: 'కస్టమర్ ఆర్డర్లు',
    welcome: 'శ్రీ లక్ష్మి ముడి మిల్‌కు స్వాగతం',
    storefrontHeadline: 'తాజా ముది, నమ్మకమైన నాణ్యత',
    storefrontDescription: 'వస్తువులను చూడండి, కావలసిన పరిమాణం ఎంచుకుని పికప్ కోసం ఆర్డర్ చేయండి.',
    imageUseNote: 'చిత్రాలు వడ్డించే సూచనలు మాత్రమే; దుకాణం ప్యాకేజింగ్‌ను చూపవు.',
  },
  navigation: {
    home: 'హోమ్',
    settings: 'సెట్టింగ్‌లు',
    designSystem: 'డిజైన్ నమూనా',
  },
  language: {
    choose: 'మీ భాషను ఎంచుకోండి',
    label: 'భాష',
    help: 'మీకు నచ్చిన భాషను ఎంచుకోండి.',
    savedOnDevice: 'మీ భాషా ఎంపిక ఈ పరికరంలో భద్రపరచబడింది.',
    profileNotConnected: 'మీ ఎంపిక ఈ పరికరంలో భద్రపరచబడుతుంది. ప్రొఫైల్ సమకాలీకరణ ప్రస్తుతం అందుబాటులో లేదు.',
    profileConnected: 'మీ భాషా ఎంపిక మీ ప్రొఫైల్‌లోనూ భద్రపరచబడుతుంది.',
    profileSyncFailed: 'ప్రొఫైల్‌లో భాషను భద్రపరచలేకపోయాం. మళ్లీ ప్రయత్నించండి.',
    saveFailed: 'భాషా ఎంపికను భద్రపరచలేకపోయాం. మళ్లీ ప్రయత్నించండి.',
    selected: 'ఎంచుకున్నారు',
  },
  actions: {
    continue: 'కొనసాగించండి',
    viewDetails: 'వివరాలు చూడండి',
    backToStart: 'ప్రారంభానికి వెళ్లు',
    viewDesignSystem: 'డిజైన్ నమూనా చూడండి',
    save: 'భద్రపరచండి',
    retry: 'మళ్లీ ప్రయత్నించండి',
    confirm: 'నిర్ధారించండి',
    cancel: 'రద్దు చేయండి',
    unavailable: 'అందుబాటులో లేదు',
  },
  fields: {
    productName: 'వస్తువు పేరు',
    phoneNumber: 'ఫోన్ నంబర్',
    quantity: 'పరిమాణం',
    pickupWindow: 'తీసుకెళ్లే సమయం',
    pickupDate: 'తీసుకెళ్లే తేదీ',
    pickupStartTime: 'ప్రారంభ సమయం',
    pickupEndTime: 'ముగింపు సమయం',
  },
  validation: {
    required: 'ఈ వివరాన్ని నమోదు చేయండి.',
    phoneNumber: 'సరైన ఫోన్ నంబర్ నమోదు చేయండి.',
    generic: 'దయచేసి మళ్లీ ప్రయత్నించండి.',
  },
  help: {
    productName: 'మీకు కావలసిన వస్తువు పేరును నమోదు చేయండి.',
    phoneNumber: 'దేశ కోడ్ ఎంచుకుని ఫోన్ నంబర్ నమోదు చేయండి.',
    pickupWindow: 'వస్తువులు తీసుకెళ్లే తేదీ, సమయాన్ని ఎంచుకోండి.',
    language: 'ఈ ఎంపికను తర్వాత సెట్టింగ్‌లలో మార్చవచ్చు.',
  },
  orderStatus: {
    requested: 'అభ్యర్థించబడింది',
    accepted: 'ఆమోదించబడింది',
    preparing: 'తయారవుతోంది',
    ready: 'సిద్ధంగా ఉంది',
    collected: 'తీసుకెళ్లారు',
    rejected: 'తిరస్కరించబడింది',
    cancelled: 'రద్దు చేయబడింది',
  },
  accessibility: {
    languageSelector: 'భాష ఎంచుకునే జాబితా',
    countryCodeSelector: 'దేశ కోడ్',
    themeSelector: 'థీమ్ ఎంచుకోండి',
    increaseQuantity: 'పరిమాణం పెంచండి',
    decreaseQuantity: 'పరిమాణం తగ్గించండి',
    retry: 'మళ్లీ ప్రయత్నించండి',
    navigation: 'ప్రధాన నావిగేషన్',
  },
  audio: {
    readAloud: 'చదివి వినిపించండి',
    stopReading: 'చదవడం ఆపండి',
    unavailable: 'చదివి వినిపించే సదుపాయం త్వరలో అందుబాటులో ఉంటుంది.',
  },
  settings: {
    title: 'సెట్టింగ్‌లు',
    description: 'యాప్ భాష, రంగు థీమ్ మరియు వాయిస్ మార్గదర్శకాన్ని ఎంచుకోండి.',
    theme: 'రంగు థీమ్',
    lightTheme: 'లైట్ మోడ్',
    spiceTheme: 'మసాలా రంగులు',
    darkTheme: 'డార్క్ మోడ్',
    themeSaveFailed: 'థీమ్‌ను ఈ పరికరంలో సేవ్ చేయలేకపోయాం.',
    voiceGuidance: 'చదివి వినిపించే మార్గదర్శకం',
    voiceGuidanceEnabled: 'వాయిస్ మార్గదర్శకం ఆన్',
    voiceGuidanceDisabled: 'వాయిస్ మార్గదర్శకం ఆఫ్',
  },
  auth: {
    title: 'సైన్ ఇన్ చేయండి',
    customerSignIn: 'కస్టమర్',
    staffSignIn: 'సిబ్బంది లేదా యజమాని',
    phoneOtp: 'ఫోన్‌తో సైన్ ఇన్',
    emailPassword: 'ఇమెయిల్‌తో సైన్ ఇన్',
    sendCode: 'ధృవీకరణ కోడ్ పంపండి',
    verifyCode: 'కోడ్ ధృవీకరించండి',
    verificationCode: 'ధృవీకరణ కోడ్',
    codeSent: 'మీ ఫోన్‌కు కోడ్ పంపించాం.',
    email: 'ఇమెయిల్',
    password: 'పాస్‌వర్డ్',
    showPassword: 'పాస్‌వర్డ్ చూపించండి',
    hidePassword: 'పాస్‌వర్డ్ దాచండి',
    signIn: 'సైన్ ఇన్',
    createAccount: 'ఖాతా సృష్టించండి',
    dontHaveAccount: 'ఖాతా లేదా?',
    alreadyHaveAccount: 'ఇప్పటికే ఖాతా ఉందా?',
    or: 'లేదా',
    socialSignInOrSignUp: 'సోషల్ ఖాతాతో సైన్ అప్ చేయండి లేదా సైన్ ఇన్ చేయండి',
    continueWithProvider: '{{provider}}తో కొనసాగించండి',
    signupAccessNote:
      'ఖాతా సృష్టించడం వల్ల డాష్‌బోర్డ్ యాక్సెస్ రాదు. సిబ్బందికి యజమాని ఆహ్వానం, యజమానులకు నిర్వాహక అనుమతి అవసరం.',
    phoneVerificationRequired: 'ప్రొఫైల్ భద్రపరచే ముందు మీ ఫోన్ నంబర్‌ను ధృవీకరించండి.',
    phoneVerified: 'ఫోన్ నంబర్ ధృవీకరించబడింది.',
    confirmPassword: 'పాస్‌వర్డ్‌ను నిర్ధారించండి',
    accountCreated:
      'ఖాతా సృష్టించగలిగితే, ధృవీకరణ లింక్ కోసం మీ ఇన్‌బాక్స్ చూడండి. సిబ్బంది యాక్సెస్‌కు యజమాని ఆహ్వానం, యజమాని యాక్సెస్‌కు నిర్వాహక అనుమతి అవసరం.',
    passwordMismatch: 'పాస్‌వర్డ్‌లు సరిపోలడం లేదు.',
    passwordTooShort: 'పాస్‌వర్డ్ కనీసం 8 అక్షరాలు ఉండాలి.',
    recoverPassword: 'పాస్‌వర్డ్‌ను తిరిగి పొందండి',
    recoverySent: 'పాస్‌వర్డ్ మార్చడానికి లింక్ పంపించాం.',
    onboardingTitle: 'మీ వివరాలు నమోదు చేయండి',
    fullName: 'పూర్తి పేరు',
    addressOptional: 'చిరునామా (ఐచ్ఛికం)',
    addressLine1: 'ఇంటి చిరునామా',
    addressLine2: 'అదనపు చిరునామా',
    locality: 'ప్రాంతం',
    city: 'నగరం',
    state: 'రాష్ట్రం',
    postalCode: 'పిన్ కోడ్',
    deliveryNotes: 'చిరునామా గమనికలు',
    saveProfile: 'ప్రొఫైల్ భద్రపరచండి',
    signOut: 'సైన్ అవుట్',
    signOutFailed: 'సైన్ అవుట్ చేయడం సాధ్యపడలేదు.',
    profileSaved: 'మీ వివరాలు భద్రపరచబడ్డాయి.',
    inviteOnly: 'దుకాణ సిబ్బంది ఖాతాలు ఆహ్వానం ద్వారా మాత్రమే అందుబాటులో ఉంటాయి.',
    invitePending: 'మీ దుకాణ ఖాతా ఆహ్వానం ఇంకా సక్రియం కాలేదు.',
    shopAddressUnavailable: 'చిరునామా భద్రపరచడానికి దుకాణం సెటప్ పూర్తి కావాలి.',
    customerAccount: 'కస్టమర్ ఖాతా',
    staffDashboard: 'సిబ్బంది డాష్‌బోర్డ్',
    ownerDashboard: 'యజమాని డాష్‌బోర్డ్',
    updatePassword: 'పాస్‌వర్డ్ మార్చండి',
    loading: 'లోడ్ అవుతోంది…',
  },
  tenant: {
    shopLabel: 'దుకాణం',
    chooseShop: 'దుకాణాన్ని ఎంచుకోండి',
    applyForOwnership: 'మీ దుకాణాన్ని నమోదు చేయడానికి దరఖాస్తు చేయండి',
    storeName: 'దుకాణం పేరు',
    storeCity: 'నగరం',
    supportPhone: 'సంప్రదింపు ఫోన్',
    submitApplication: 'దరఖాస్తు పంపండి',
    applicationSubmitted: 'దరఖాస్తు సమర్పించబడింది.',
    applicationPending: 'దరఖాస్తు సమీక్షలో ఉంది.',
    applicationApproved: 'దరఖాస్తు ఆమోదించబడింది.',
    applicationRejected: 'దరఖాస్తు తిరస్కరించబడింది.',
    acceptInvitation: 'సిబ్బంది ఆహ్వానాన్ని అంగీకరించండి',
    invitationAccepted: 'సిబ్బంది ఆహ్వానం అంగీకరించబడింది.',
    pickupEnabled: 'పికప్ ఆర్డర్లు అంగీకరించండి',
    openingTime: 'ప్రారంభ సమయం',
    closingTime: 'ముగింపు సమయం',
    pickupDays: 'పికప్ రోజులు',
    pickupWindowMinutes: 'పికప్ సమయ విరామం (నిమిషాలు)',
    minimumAdvanceNotice: 'కనీస ముందస్తు సమయం (నిమిషాలు)',
    timezone: 'సమయ మండలం',
    shopSettings: 'దుకాణ సెట్టింగ్‌లు',
  },
  dashboard: {
    title: 'దుకాణ డాష్‌బోర్డ్',
    overviewBannerTitle: 'దుకాణం పనితీరు ఒక్క చూపులో',
    overviewBannerDescription: 'అమ్మకాలు, ఆర్డర్లు, స్టాక్‌ను చూసి ముందుగా ఏ పని చేయాలో నిర్ణయించండి.',
    paidSalesToday: 'ఈ రోజు చెల్లించిన అమ్మకాలు',
    requestedOrders: 'అనుమతి కావాల్సిన ఆర్డర్లు',
    activeOrders: 'అంగీకరించిన/తయారీ ఆర్డర్లు',
    readyOrders: 'తీసుకోవడానికి సిద్ధం',
    lowStockProducts: 'తక్కువ స్టాక్ వస్తువులు',
    unpaidOrders: 'చెల్లించని/పాక్షిక చెల్లింపు ఆర్డర్లు',
    recentOrders: 'ఇటీవలి ఆర్డర్లు',
    pickupSchedule: 'ఈ రోజు తీసుకోవాల్సిన షెడ్యూల్',
    inventorySummary: 'స్టాక్ సారాంశం',
    quickActions: 'త్వరిత చర్యలు',
    staffAdministration: 'సిబ్బంది నిర్వహణ',
    staffNoPermissions: 'మీ ఖాతాకు సిబ్బంది అనుమతులు కేటాయించలేదు. దుకాణ యజమానిని సంప్రదించండి.',
    staffNoDashboardAccess: 'మీ కేటాయించిన అనుమతులతో డాష్‌బోర్డ్ గణాంకాలు అందుబాటులో లేవు.',
    noRecentOrders: 'ఇటీవలి ఆర్డర్లు లేవు.',
    noPickupSchedule: 'ఈ రోజు తీసుకోవాల్సిన ఆర్డర్లు లేవు.',
    accessDenied: 'ఈ విభాగానికి మీకు అనుమతి లేదు.',
    notifications: 'నోటిఫికేషన్లు',
    signInForNotifications: 'నోటిఫికేషన్లను చూడటానికి సైన్ ఇన్ చేయండి.',
    markAllRead: 'అన్నింటినీ చదివినవిగా గుర్తించండి',
    noNotifications: 'కొత్త నోటిఫికేషన్లు లేవు.',
    translationUnavailable: 'అనువాదం అందుబాటులో లేదు.',
  },
  catalog: {
    title: 'వస్తువులు చూడండి',
    refresh: 'వస్తువులను మళ్లీ లోడ్ చేయండి',
    search: 'వస్తువుల కోసం వెతకండి',
    searchHelp: 'పేరు ద్వారా వెతకండి.',
    allCategories: 'అన్ని రకాలు',
    noProducts: 'వస్తువులు కనిపించలేదు',
    noProductsHelp: 'వేరే పదం లేదా రకాన్ని ఎంచుకుని మళ్లీ చూడండి.',
    loading: 'వస్తువులు లోడ్ అవుతున్నాయి…',
    errorTitle: 'వస్తువులు చూపలేకపోయాం',
    retry: 'మళ్లీ ప్రయత్నించండి',
    previousPage: 'మునుపటి పేజీ',
    nextPage: 'తర్వాతి పేజీ',
    page: 'పేజీ',
    viewProduct: 'వస్తువు వివరాలు చూడండి',
    productDetails: 'వస్తువు వివరాలు',
    chooseUnit: 'ప్యాకెట్ లేదా కొలత ఎంచుకోండి',
    quantity: 'ఎన్ని కావాలి',
    estimatedTotal: 'అంచనా మొత్తం',
    availabilityEstimate: 'ఇది తాజా స్టాక్ అంచనా మాత్రమే. ఆర్డర్ నిర్ధారణ సమయంలో దుకాణం లభ్యతను మళ్లీ నిర్ధారిస్తుంది.',
    imageUnavailable: 'వస్తువు ఫోటో అందుబాటులో లేదు',
    minimumOrder: 'కనీస ఆర్డర్',
    maximumOrder: 'గరిష్ఠ ఆర్డర్',
    notFound: 'ఈ వస్తువు అందుబాటులో లేదు.',
    shopNotConfigured: 'వస్తువులు చూపడానికి దుకాణం వివరాలు సెటప్ చేయాలి.',
    baseUnit: {
      gram: 'గ్రా.',
      piece: 'ముక్కలు',
    },
    status: {
      available: 'లభ్యత ఉంది',
      lowStock: 'స్టాక్ తక్కువ',
      outOfStock: 'ప్రస్తుతం స్టాక్ లేదు',
      untracked: 'స్టాక్ లెక్కించబడదు',
      unknown: 'లభ్యత నిర్ధారించబడలేదు',
    },
  },
  orderRequest: {
    addToOrder: 'ఆర్డర్‌లో చేర్చండి',
    adding: 'చేర్చుతున్నాం…',
    title: 'ఆర్డర్ వివరాలు చూడండి',
    loading: 'ఆర్డర్ వివరాలు లోడ్ అవుతున్నాయి…',
    empty: 'ఆర్డర్‌లో వస్తువులు లేవు',
    emptyHelp: 'వస్తువులు ఎంచుకుని ఆర్డర్ వివరాలు చూడండి.',
    browseProducts: 'వస్తువులు చూడండి',
    removeItem: 'తొలగించండి',
    pickupDate: 'తీసుకెళ్లే తేదీ',
    pickupWindow: 'తీసుకెళ్లే సమయం',
    chooseDate: 'తేదీ ఎంచుకోండి',
    chooseWindow: 'సమయం ఎంచుకోండి',
    noWindows: 'ఈ తేదీన తీసుకెళ్లే సమయాలు లేవు. మరో తేదీ ఎంచుకోండి.',
    customerNote: 'దుకాణానికి గమనిక',
    customerNoteOptional: 'ఇది ఐచ్ఛికం.',
    items: 'వస్తువులు',
    estimatedTotal: 'అంచనా మొత్తం',
    estimateUnavailable: 'అంచనా మొత్తాన్ని చూపలేకపోయాం. పరిమాణాలను చూసి మళ్లీ ప్రయత్నించండి.',
    confirmedTotal: 'ఆర్డర్ మొత్తం',
    submit: 'ఆర్డర్ అభ్యర్థించండి',
    submitting: 'పంపుతున్నాం…',
    schedulingUnavailable: 'దుకాణం తీసుకెళ్లే సమయాలు ఇంకా సెటప్ చేయలేదు.',
    unavailableProduct: 'ఈ వస్తువు లేదా కొలత ఇప్పుడు అందుబాటులో లేదు.',
    invalidQuantity: 'ఈ వస్తువు పరిమాణం ఆర్డర్ నియమాలకు సరిపోవడం లేదు.',
    submissionError: 'ఆర్డర్ అభ్యర్థన పంపలేకపోయాం. వివరాలు చూసి మళ్లీ ప్రయత్నించండి.',
    confirmationTitle: 'ఆర్డర్ అభ్యర్థన పంపబడింది',
    orderReference: 'ఆర్డర్ నంబర్',
    tracking: 'ఆర్డర్ స్థితి',
    trackOrder: 'ఆర్డర్ స్థితి చూడండి',
    notFound: 'ఈ ఆర్డర్ కనిపించలేదు.',
    pickupDetails: 'తీసుకెళ్లే వివరాలు',
  },
  customerProfile: {
    title: 'నా ఖాతా',
    profile: 'నా వివరాలు',
    saveProfile: 'వివరాలు భద్రపరచండి',
    saving: 'భద్రపరుస్తున్నాం…',
    profileSaved: 'మీ వివరాలు భద్రపరచబడ్డాయి.',
    profileFailed: 'మీ వివరాలను భద్రపరచలేకపోయాం.',
    phoneVerified: 'ఫోన్ నంబర్ ధృవీకరించబడింది',
    phoneUnverified: 'ఫోన్ నంబర్ ఇంకా ధృవీకరించబడలేదు',
    addresses: 'చిరునామాలు',
    addAddress: 'చిరునామా చేర్చండి',
    editAddress: 'చిరునామా మార్చండి',
    addressLabel: 'చిరునామా పేరు',
    addressLine1: 'ఇంటి నంబర్, వీధి',
    addressLine2: 'అదనపు చిరునామా',
    locality: 'ప్రాంతం',
    city: 'నగరం',
    state: 'రాష్ట్రం',
    postalCode: 'పిన్ కోడ్',
    deliveryNotes: 'చేరుకునే సూచనలు',
    defaultAddress: 'ప్రధాన చిరునామా',
    makeDefault: 'ప్రధాన చిరునామాగా పెట్టండి',
    saveAddress: 'చిరునామా భద్రపరచండి',
    deleteAddress: 'చిరునామా తొలగించండి',
    noAddresses: 'చిరునామాలు ఇంకా లేవు.',
    addressSaved: 'చిరునామా భద్రపరచబడింది.',
    addressDeleted: 'చిరునామా తొలగించబడింది.',
    orderHistory: 'నా ఆర్డర్లు',
    noOrders: 'మీ ఆర్డర్లు ఇక్కడ కనిపిస్తాయి.',
    reorder: 'మళ్లీ ఆర్డర్ చేయండి',
    reorderConfirm: 'ప్రస్తుత ఆర్డర్ జాబితాను ఈ వస్తువులతో మార్చాలా?',
    support: 'దుకాణాన్ని సంప్రదించండి',
    contactShop: 'ఫోన్ చేయండి',
    supportUnavailable: 'దుకాణం సంప్రదింపు నంబర్ ఇంకా అందుబాటులో లేదు.',
    customerSearch: 'కస్టమర్ పేరు లేదా ధృవీకరించిన ఫోన్‌తో వెతకండి',
    customerSearchHelp: 'పేరు లేదా ధృవీకరించిన ఫోన్ నంబర్‌లో కొంత భాగం నమోదు చేయండి.',
    searchCustomers: 'కస్టమర్లను వెతకండి',
    noCustomers: 'కస్టమర్లు కనిపించలేదు.',
    verifiedPhone: 'ధృవీకరించిన ఫోన్',
    unverifiedPhone: 'ధృవీకరించని ఫోన్',
    internalNotes: 'దుకాణం కోసం అంతర్గత గమనికలు',
    addNote: 'గమనిక భద్రపరచండి',
    notePlaceholder: 'కస్టమర్ గురించి అంతర్గత గమనిక',
    noteSaved: 'గమనిక భద్రపరచబడింది.',
    noNotes: 'అంతర్గత గమనికలు లేవు.',
    ordersUnavailable: 'ఆర్డర్ చరిత్ర చూడటానికి మీకు అనుమతి లేదు.',
    paymentsUnavailable: 'చెల్లింపు వివరాలు చూడటానికి మీకు అనుమతి లేదు.',
    paymentSummary: 'చెల్లింపు వివరాలు',
    paid: 'చెల్లించినది',
    due: 'బాకీ',
    customerNotFound: 'కస్టమర్ కనిపించలేదు.',
    loading: 'ఖాతా వివరాలు లోడ్ అవుతున్నాయి…',
    loadError: 'ఖాతా వివరాలు లోడ్ కాలేదు.',
    retry: 'మళ్లీ ప్రయత్నించండి',
  },
  orderManagement: {
    title: 'ఆర్డర్ నిర్వహణ',
    description: 'ఆర్డర్ అభ్యర్థనలను పరిశీలించి, స్టాక్‌ను కేటాయించి, స్థితిని మార్చండి.',
    loading: 'ఆర్డర్లు లోడ్ అవుతున్నాయి…',
    loadError: 'ఆర్డర్లను చూపలేకపోయాం.',
    retry: 'మళ్లీ ప్రయత్నించండి',
    shopNotConfigured: 'దుకాణం సెటప్ కాలేదు. మళ్లీ ప్రయత్నించండి.',
    refresh: 'ఆర్డర్లను మళ్లీ లోడ్ చేయండి',
    pickupDate: 'తీసుకెళ్లే తేదీ',
    status: 'ఆర్డర్ స్థితి',
    allStatuses: 'అన్ని స్థితులు',
    applyFilters: 'ఫలితాలు చూపండి',
    moreActions: 'ఇతర చర్యలు',
    empty: 'ఆర్డర్లు కనిపించలేదు',
    emptyDescription: 'ఎంచుకున్న తేదీ లేదా స్థితికి సరిపోయే ఆర్డర్లు లేవు.',
    orderReference: 'ఆర్డర్ నంబర్',
    customer: 'కస్టమర్',
    items: 'వస్తువులు',
    pickup: 'తీసుకెళ్లే సమయం',
    total: 'మొత్తం',
    stockAvailability: 'స్టాక్ లభ్యత',
    requestedQuantity: 'అవసరమైన పరిమాణం',
    availableQuantity: 'అమ్మకానికి అందుబాటులో ఉంది',
    notTracked: 'ఈ వస్తువుకు స్టాక్ లెక్కించబడదు.',
    accept: 'ఆర్డర్ ఆమోదించండి',
    reject: 'ఆర్డర్ తిరస్కరించండి',
    prepare: 'తయారీ ప్రారంభించండి',
    markReady: 'తీసుకెళ్లడానికి సిద్ధం',
    collect: 'తీసుకెళ్లినట్లు గుర్తించండి',
    cancelOrder: 'ఆర్డర్ రద్దు చేయండి',
    reasonForChange: 'తిరస్కరణ లేదా రద్దుకు కారణం',
    reasonRequired: 'కొనసాగించడానికి కారణం నమోదు చేయండి.',
    confirmTitle: 'ఆర్డర్ స్థితిని మార్చాలా?',
    confirmDescription: 'ఈ మార్పు ఆర్డర్ స్థితి మరియు స్టాక్‌ను ప్రభావితం చేస్తుంది.',
    confirmAction: 'నిర్ధారించండి',
    dismiss: 'వద్దు',
    transitionFailed: 'ఆర్డర్ స్థితిని మార్చలేకపోయాం.',
    retryAction: 'మళ్లీ ప్రయత్నించండి',
    transitionSucceeded: 'ఆర్డర్ స్థితి నవీకరించబడింది.',
  },
  fulfilment: {
    title: 'తీసుకెళ్లే ఆర్డర్లు',
    description: 'తయారీ, చెల్లింపు నమోదు, ఆర్డర్ అప్పగింతను నిర్వహించండి.',
    search: 'ఆర్డర్ నంబర్ లేదా ఫోన్‌తో వెతకండి',
    searchHelp: 'ఆర్డర్ నంబర్ లేదా కస్టమర్ ఫోన్ నంబర్ నమోదు చేయండి.',
    noPermissionOrders: 'ఈ దుకాణం ఆర్డర్లు చూడటానికి మీకు అనుమతి లేదు.',
    noPermissionCustomers: 'ఆర్డర్ వివరాలకు కస్టమర్ వివరాలు చూడటానికి అనుమతి కావాలి.',
    noManageOrders: 'ఆర్డర్ స్థితిని మార్చడానికి మీకు అనుమతి లేదు.',
    noManagePayments: 'చెల్లింపు నమోదు చేయడానికి మీకు అనుమతి లేదు.',
    verifyItems: 'అన్ని వస్తువులు, పరిమాణాలు సరిగ్గా ఉన్నాయని నిర్ధారించాను.',
    partialCollectionUnsupported: 'పాక్షికంగా వస్తువులు ఇవ్వడం అందుబాటులో లేదు. పూర్తి ఆర్డర్ మాత్రమే అప్పగించవచ్చు.',
    collectAll: 'పూర్తి ఆర్డర్ అప్పగించండి',
    collectionSucceeded: 'ఆర్డర్ అప్పగించబడింది.',
    timeline: 'స్థితి చరిత్ర',
    readyAt: 'సిద్ధం చేసిన సమయం',
    receipt: 'రసీదు',
    printReceipt: 'రసీదు ముద్రించండి',
    shareReceipt: 'రసీదు పంచుకోండి',
    receiptTitle: 'ఆర్డర్ రసీదు',
    paymentSummary: 'చెల్లింపు వివరాలు',
    paidSoFar: 'ఇప్పటివరకు చెల్లించినది',
    balanceDue: 'మిగిలిన మొత్తం',
    noPayments: 'చెల్లింపులు నమోదు కాలేదు.',
    paymentAccessUnavailable: 'చెల్లింపు వివరాలు చూడటానికి అనుమతి లేదు.',
    recordPayment: 'చెల్లింపు నమోదు',
    amount: 'మొత్తం (రూ.)',
    method: 'చెల్లింపు విధానం',
    status: 'చెల్లింపు స్థితి',
    reference: 'చెల్లింపు సూచన',
    referenceOptional: 'ఐచ్ఛికం',
    savePayment: 'చెల్లింపు భద్రపరచండి',
    savingPayment: 'భద్రపరుస్తున్నాం…',
    paymentSaved: 'చెల్లింపు నమోదు చేయబడింది.',
    paymentFailed: 'చెల్లింపును నమోదు చేయలేకపోయాం.',
    cash: 'నగదు',
    upi: 'యూపీఐ',
    other: 'ఇతర',
    pending: 'పెండింగ్',
    completed: 'పూర్తయింది',
    failed: 'విఫలమైంది',
    refunded: 'వాపసు ఇచ్చారు',
    partially_refunded: 'కొంత మొత్తం వాపసు',
  },
  payments: {
    title: 'చెల్లింపుల సరిచూడటం',
    description: 'నమోదైన చెల్లింపులు, వాపసులు మరియు సవరణలను సమీక్షించండి.',
    loading: 'చెల్లింపు వివరాలు లోడ్ అవుతున్నాయి…',
    errorTitle: 'చెల్లింపు వివరాలు చూపలేకపోయాం',
    retry: 'మళ్లీ ప్రయత్నించండి',
    refresh: 'చెల్లింపులను రిఫ్రెష్ చేయండి',
    live: 'లైవ్‌లో ఉంది',
    reconnecting: 'మళ్లీ కనెక్ట్ అవుతోంది',
    lastUpdated: 'చివరిగా నవీకరించిన సమయం',
    searchActivity: 'చెల్లింపు కార్యకలాపాలను వెతకండి',
    searchActivityPlaceholder: 'ఆర్డర్, కస్టమర్ లేదా సూచనతో వెతకండి',
    filterActivity: 'కార్యకలాప రకం',
    allActivity: 'అన్ని కార్యకలాపాలు',
    paymentsOnly: 'చెల్లింపులు',
    adjustmentsOnly: 'వాపసులు, సవరణలు',
    noMatchingEntries: 'ఈ ఫిల్టర్‌లకు సరిపోయే కార్యకలాపాలు లేవు.',
    noMatchingEntriesDescription: 'వేరే పదం లేదా కార్యకలాప రకాన్ని ఎంచుకుని ప్రయత్నించండి.',
    empty: 'ఇంకా చెల్లింపు కార్యకలాపాలు లేవు.',
    activity: 'ఇటీవలి కార్యకలాపాలు',
    activityLimit: 'ఇటీవలి 100 కార్యకలాపాలు మాత్రమే చూపబడతాయి; పై మొత్తాలు మొత్తం చరిత్రను కలుపుతాయి.',
    collectedPaise: 'వసూలైన మొత్తం',
    cashCollectedPaise: 'నగదు ద్వారా',
    upiCollectedPaise: 'యూపీఐ ద్వారా',
    otherCollectedPaise: 'ఇతర విధానాల ద్వారా',
    refundedPaise: 'వాపసులు',
    correctionCreditsPaise: 'సవరణ క్రెడిట్లు',
    correctionDebitsPaise: 'సవరణ డెబిట్లు',
    netCollectedPaise: 'నికర వసూళ్లు',
    completedPaymentCount: 'పూర్తయిన చెల్లింపులు',
    customer: 'కస్టమర్',
    order: 'ఆర్డర్',
    paidAt: 'చెల్లించిన సమయం',
    recordedAt: 'నమోదైన సమయం',
    recordedBy: 'నమోదు చేసినవారు',
    reference: 'సూచన',
    note: 'గమనిక',
    adjustmentNote: 'వాపసు లేదా సవరణకు కారణం',
    addAdjustment: 'వాపసు / సవరణ నమోదు',
    saveAdjustment: 'నమోదు చేయండి',
    savingAdjustment: 'నమోదు అవుతోంది…',
    adjustmentSaved: 'వాపసు లేదా సవరణ నమోదు అయింది.',
    adjustmentFailed: 'వాపసు లేదా సవరణ నమోదు చేయలేకపోయాం.',
    adjustmentType: 'చర్య',
    direction: 'మొత్తం దిశ',
    amount: 'మొత్తం (రూ.)',
    method: 'విధానం',
    refund: 'వాపసు',
    correction: 'సవరణ',
    debit: 'తగ్గింపు',
    credit: 'పెంపు',
    reason: 'వివరణ',
    noEntries: 'ఈ చెల్లింపుకు ఇంకా సవరణలు లేవు.',
    revenueTiming: 'వసూళ్లు పూర్తయిన చెల్లింపుల సమయాల ప్రకారం లెక్కించబడతాయి; ఆర్డర్ ఆమోదం ఆదాయంగా పరిగణించబడదు.',
    state: {
      unpaid: 'చెల్లించలేదు',
      partially_paid: 'కొంత చెల్లించారు',
      paid: 'పూర్తిగా చెల్లించారు',
      partially_refunded: 'కొంత వాపసు ఇచ్చారు',
      refunded: 'పూర్తిగా వాపసు ఇచ్చారు',
    },
  },
  finances: {
    title: 'కొనుగోళ్లు, ఖర్చులు మరియు నివేదికలు',
    description: 'కొనుగోళ్లను నమోదు చేసి, స్టాక్ స్వీకరించండి; ఖర్చులు మరియు వ్యాపార నివేదికలను చూడండి.',
    loading: 'ఆర్థిక వివరాలు లోడ్ అవుతున్నాయి…',
    errorTitle: 'ఆర్థిక వివరాలు లోడ్ కాలేదు',
    retry: 'మళ్లీ ప్రయత్నించండి',
    refresh: 'వివరాలను మళ్లీ లోడ్ చేయండి',
    accessDenied: 'ఆర్థిక లేదా స్టాక్ వివరాలు చూడటానికి మీకు అనుమతి లేదు.',
    purchaseTitle: 'స్టాక్ కొనుగోలు నమోదు',
    purchaseDescription: 'మొదట కొనుగోలును చిత్తుప్రతిగా భద్రపరచండి. స్టాక్ పెరగడానికి “స్టాక్ స్వీకరించండి” ఎంచుకోండి.',
    supplier: 'సరఫరాదారు',
    purchaseDate: 'కొనుగోలు తేదీ',
    invoiceReference: 'బిల్లు / సూచన నంబర్',
    note: 'గమనిక',
    product: 'వస్తువు',
    unit: 'కొలత',
    quantity: 'పరిమాణం',
    unitCost: 'ప్రధాన కొలతకు ఖర్చు (రూ.)',
    unitCostHelp: 'ఉదాహరణ: కిలోకు ₹60 అంటే గ్రాముకు ₹0.06.',
    addItem: 'మరో వస్తువు చేర్చండి',
    removeItem: 'వస్తువును తొలగించండి',
    saveDraft: 'కొనుగోలు చిత్తుప్రతిగా భద్రపరచండి',
    savingDraft: 'భద్రపరుస్తున్నాం…',
    draftSaved: 'కొనుగోలు చిత్తుప్రతిగా భద్రపడింది.',
    receiveStock: 'స్టాక్ స్వీకరించండి',
    receivingStock: 'స్టాక్ చేర్చుతున్నాం…',
    purchaseReceived: 'స్టాక్ స్వీకరించబడింది.',
    cancelDraft: 'చిత్తుప్రతిని రద్దు చేయండి',
    purchaseCancelled: 'కొనుగోలు చిత్తుప్రతి రద్దు అయింది.',
    purchaseList: 'ఇటీవలి కొనుగోళ్లు',
    noPurchases: 'కొనుగోళ్లు ఇంకా నమోదు కాలేదు.',
    draft: 'చిత్తుప్రతి',
    received: 'స్వీకరించబడింది',
    cancelled: 'రద్దు అయింది',
    expensesTitle: 'ఖర్చులు నమోదు',
    expenseTitle: 'ఖర్చు వివరాలు',
    category: 'ఖర్చు రకం',
    rent: 'అద్దె',
    utilities: 'విద్యుత్ / నీరు',
    transport: 'రవాణా',
    supplies: 'సరుకులు',
    wages: 'జీతాలు',
    otherCategory: 'ఇతర ఖర్చు',
    amount: 'మొత్తం (రూ.)',
    expenseDate: 'ఖర్చు తేదీ',
    method: 'చెల్లింపు విధానం',
    cash: 'నగదు',
    upi: 'UPI',
    other: 'ఇతర విధానం',
    receipt: 'రసీదు ఫైల్',
    receiptOptional: 'రసీదు ఐచ్ఛికం',
    receiptHelp: 'JPG, PNG లేదా PDF; గరిష్ఠంగా 5 MB.',
    saveExpense: 'ఖర్చు నమోదు చేయండి',
    savingExpense: 'నమోదు చేస్తున్నాం…',
    expenseSaved: 'ఖర్చు నమోదు అయింది.',
    receiptUploadFailed: 'ఖర్చు నమోదు అయింది, కానీ రసీదు జత కాలేదు. మళ్లీ ప్రయత్నించండి.',
    retryReceipt: 'రసీదును మళ్లీ జత చేయండి',
    viewReceipt: 'రసీదు చూడండి',
    noExpenses: 'ఖర్చులు ఇంకా నమోదు కాలేదు.',
    recordedBy: 'నమోదు చేసిన ఖాతా',
    reportsTitle: 'వ్యాపార నివేదికలు',
    today: 'ఈ రోజు',
    week: 'ఈ వారం',
    month: 'ఈ నెల',
    year: 'ఈ సంవత్సరం',
    custom: 'తేదీలు ఎంచుకోండి',
    startDate: 'ప్రారంభ తేదీ',
    lastIncludedDate: 'చివరి లెక్కించే తేదీ',
    exclusiveEndHelp: 'ఈ తేదీని కూడా నివేదికలో చేర్చుతాం; డేటాబేస్ దాని తర్వాతి రోజు ప్రారంభాన్ని ముగింపు సరిహద్దుగా ఉపయోగిస్తుంది.',
    runReport: 'నివేదిక తయారు చేయండి',
    runningReport: 'నివేదిక తయారవుతోంది…',
    exportCsv: 'CSV డౌన్‌లోడ్ చేయండి',
    generatedAt: 'నివేదిక సమయం',
    orderCount: 'ఆర్డర్ల సంఖ్య',
    salesRevenue: 'పూర్తయిన ఆర్డర్ల అమ్మకాలు',
    collected: 'పూర్తయిన చెల్లింపులు',
    cashCollected: 'నగదు వసూళ్లు',
    upiCollected: 'UPI వసూళ్లు',
    otherCollected: 'ఇతర వసూళ్లు',
    refunds: 'వాపసులు',
    netSales: 'వాపసుల తర్వాత అమ్మకాలు',
    outstanding: 'ఇంకా రావాల్సిన మొత్తం',
    stockPurchases: 'స్వీకరించిన స్టాక్ కొనుగోళ్లు',
    operatingExpenses: 'నిర్వహణ ఖర్చులు',
    estimatedCogs: 'అంచనా అమ్మిన స్టాక్ ఖర్చు',
    estimatedGrossProfit: 'అంచనా స్థూల లాభం',
    estimatedNetProfit: 'అంచనా నికర లాభం',
    profitUnavailable: 'కొన్ని అమ్మిన వస్తువులకు నమోదు చేసిన కొనుగోలు ఖర్చు లేదు. లాభాన్ని లెక్కించలేం.',
    profitEstimateNote:
      'లాభం అంచనా మాత్రమే: స్వీకరించిన కొనుగోళ్ల నమోదుల ఆధారంగా ప్రతి వస్తువుకు బరువుతో కూడిన సగటు ఖర్చు. నమోదు కాని ప్రారంభ స్టాక్ ఖర్చులు ఇందులో ఉండకపోవచ్చు.',
    costCoverageRecorded: 'అన్ని అమ్మిన వస్తువులకు నమోదు చేసిన కొనుగోలు ఖర్చు ఉంది; అయినా లాభం అంచనా మాత్రమే.',
    costCoverageIncomplete: 'కొన్ని అమ్మిన వస్తువులకు కొనుగోలు ఖర్చు నమోదు కాలేదు; లాభం అందుబాటులో లేదు.',
    productSales: 'వస్తువు వారీ అమ్మకాలు',
    productName: 'వస్తువు',
    quantitySold: 'అమ్మిన పరిమాణం',
    salesAmount: 'అమ్మకాల మొత్తం',
    emptyReport: 'ఈ తేదీలకు అమ్మకాలు లేదా ఆర్డర్లు లేవు.',
  },
  inventory: {
    title: 'స్టాక్ నిర్వహణ',
    description: 'వస్తువులు, ఉన్న స్టాక్ మరియు స్టాక్ మార్పులను నిర్వహించండి.',
    loading: 'స్టాక్ వివరాలు లోడ్ అవుతున్నాయి…',
    errorTitle: 'స్టాక్ వివరాలు చూపలేకపోయాం',
    retry: 'మళ్లీ ప్రయత్నించండి',
    shopNotConfigured: 'దుకాణం సెటప్ కాలేదు. మళ్లీ ప్రయత్నించండి.',
    accessDenied: 'మీ ఖాతాకు స్టాక్ చూడటానికి అనుమతి లేదు.',
    refresh: 'స్టాక్‌ను మళ్లీ లోడ్ చేయండి',
    search: 'వస్తువుల కోసం వెతకండి',
    searchHelp: 'పేరు ద్వారా వెతకండి.',
    allCategories: 'అన్ని రకాలు',
    lowStockOnly: 'తక్కువ స్టాక్ ఉన్నవి మాత్రమే',
    lowStockAlerts: 'తక్కువ స్టాక్ హెచ్చరికలు',
    noProducts: 'వస్తువులు కనిపించలేదు',
    notRecorded: 'స్టాక్ నమోదు కాలేదు',
    notTracked: 'స్టాక్ లెక్కించబడదు',
    onHand: 'దుకాణంలో ఉన్నది',
    reserved: 'ఆర్డర్లకు కేటాయించినది',
    available: 'అమ్మకానికి అందుబాటులో ఉంది',
    lowStockThreshold: 'తక్కువ స్టాక్ పరిమితి',
    lowStock: 'తక్కువ స్టాక్',
    archived: 'ఆర్కైవ్ చేయబడింది',
    editProduct: 'వస్తువును సవరించండి',
    newProduct: 'కొత్త వస్తువు',
    archiveProduct: 'వస్తువును ఆర్కైవ్ చేయండి',
    archiveConfirmation: 'ఈ వస్తువు కస్టమర్లకు కనిపించదు. దాని స్టాక్ చరిత్ర అలాగే ఉంటుంది.',
    archiveConfirmed: 'వస్తువు ఆర్కైవ్ అయింది.',
    productName: 'వస్తువు పేరు',
    descriptionField: 'వివరణ',
    category: 'రకం',
    baseUnit: 'ప్రధాన కొలత',
    minimumOrder: 'కనీస ఆర్డర్ పరిమాణం',
    maximumOrder: 'గరిష్ఠ ఆర్డర్ పరిమాణం',
    stockTracked: 'స్టాక్ లెక్కించండి',
    sellingUnits: 'అమ్మే కొలతలు',
    unitCode: 'కొలత కోడ్',
    unitName: 'కొలత పేరు',
    baseQuantityPerUnit: 'ఒక్క కొలతలోని ప్రధాన పరిమాణం',
    priceRupees: 'ధర (₹)',
    active: 'అమ్మకానికి అందుబాటులో ఉంది',
    addUnit: 'మరొక కొలత చేర్చండి',
    saveProduct: 'వస్తువును సేవ్ చేయండి',
    savingProduct: 'సేవ్ చేస్తున్నాం…',
    productSaved: 'వస్తువు సేవ్ అయింది.',
    productSaveError: 'వస్తువును సేవ్ చేయలేకపోయాం.',
    stockMovement: 'స్టాక్ మార్పు నమోదు చేయండి',
    chooseProduct: 'వస్తువు ఎంచుకోండి',
    chooseUnit: 'కొలత ఎంచుకోండి',
    quantity: 'పరిమాణం',
    direction: 'మార్పు',
    stockIn: 'స్టాక్ చేర్చండి',
    stockOut: 'స్టాక్ తగ్గించండి',
    reason: 'కారణం',
    adjustment: 'సర్దుబాటు',
    waste: 'వృథా',
    damage: 'పాడైంది',
    correction: 'లెక్క సరిచేయడం',
    purchase: 'కొనుగోలు',
    sale: 'అమ్మకం',
    return: 'తిరిగి వచ్చినది',
    orderReservation: 'ఆర్డర్‌కు కేటాయింపు',
    orderRelease: 'ఆర్డర్ కేటాయింపు తొలగింపు',
    supplier: 'సరఫరాదారు',
    unitCostRupeesPerBase: 'ప్రధాన కొలతకు ఖర్చు (₹)',
    unitCostHelp: 'ఉదాహరణ: కిలోకు ₹60 అంటే గ్రాముకు ₹0.06.',
    note: 'గమనిక',
    recordMovement: 'మార్పు నమోదు చేయండి',
    receivePurchase: 'కొనుగోలును స్వీకరించండి',
    savingMovement: 'నమోదు చేస్తున్నాం…',
    movementSaved: 'స్టాక్ మార్పు నమోదు అయింది.',
    purchaseReceived: 'కొనుగోలు స్టాక్‌లో చేర్చబడింది.',
    movementFailed: 'స్టాక్ మార్పు నమోదు కాలేదు.',
    purchaseFailed: 'కొనుగోలు నమోదు కాలేదు.',
    history: 'ఇటీవలి స్టాక్ చరిత్ర',
    emptyHistory: 'ఇంకా స్టాక్ మార్పులు నమోదు కాలేదు.',
    actorUnknown: 'పేరు అందుబాటులో లేదు',
  },
  demo: {
    title: 'డిజైన్ నమూనా',
    workspaceTitle: 'ఇంటరాక్టివ్ యాప్ ప్రివ్యూ',
    customerArea: 'కస్టమర్ విభాగం',
    storeArea: 'దుకాణ నిర్వహణ',
    whatsappContact: 'వాట్సాప్ ద్వారా సంప్రదించండి',
    whatsappNotConfigured: 'ఈ ప్రివ్యూలో వాట్సాప్ సంప్రదింపు ఇంకా ఏర్పాటు చేయలేదు.',
    pages: {
      storefront: {
        title: 'వస్తువులు చూడండి',
        description: 'అందుబాటులో ఉన్న మురి, స్నాక్స్‌ను చూడండి. మీకు కావాల్సినవి బుట్టలో చేర్చండి.',
      },
      cart: {
        title: 'నా బుట్ట',
        description: 'పరిమాణాలను, అంచనా మొత్తాన్ని చూసి పికప్ ఆర్డర్ పంపండి.',
      },
      myOrders: {
        title: 'నా ఆర్డర్లు',
        description: 'ఆర్డర్ స్థితి, పికప్ తేదీ, చెల్లింపు వివరాలను పరిశీలించండి.',
      },
      overview: {
        title: 'దుకాణ స్థితి',
        description: 'మీరు ఎంచుకున్న కాలానికి అమ్మకాలు, ఆర్డర్లు, తక్కువ స్టాక్‌ను ఒకే చోట చూడండి.',
      },
      orders: {
        title: 'ఆర్డర్లు',
        description: 'కొత్త అభ్యర్థనలను పరిశీలించి, పికప్ వరకు ప్రతి ఆర్డర్ స్థితిని మార్చండి.',
      },
      inventory: {
        title: 'వస్తువులు, స్టాక్',
        description: 'వస్తువుల ధరలు, అందుబాటులో ఉన్న స్టాక్‌ను త్వరగా పరిశీలించండి.',
      },
      customers: {
        title: 'కస్టమర్లు',
        description: 'కస్టమర్లను వెతికి, వారి ఆర్డర్ల వివరాలు చూడండి.',
      },
      feedback: {
        title: 'కస్టమర్ సమీక్షలు',
        description: 'కస్టమర్లు ఇచ్చిన రేటింగ్‌లు, అభిప్రాయాలను ఒకే చోట చదవండి.',
      },
      payments: {
        title: 'చెల్లింపులు',
        description: 'ఏ ఆర్డర్లు చెల్లించబడ్డాయి, ఇంకా ఎంత చెల్లించాలో చూడండి.',
      },
      reports: {
        title: 'అమ్మకాలు, ఖర్చులు',
        description: 'మీరు ఎంచుకున్న తేదీలలో అమ్మకాలు, నమోదు చేసిన ఖర్చులను పోల్చండి.',
      },
      staff: {
        title: 'సిబ్బంది',
        description: 'జట్టు సభ్యుల వివరాలు, వారి సక్రియ స్థితిని నిర్వహించండి.',
      },
      settings: {
        title: 'సెట్టింగ్‌లు',
        description: 'భాష, రంగు థీమ్‌ను ఎంచుకుని, ప్రివ్యూ దుకాణం పేరును మార్చండి.',
      },
    },
    openWorkspace: 'పూర్తి యాప్ ప్రివ్యూ చూడండి',
    previewLabel: 'నమూనా ప్రివ్యూ',
    paymentMethods: 'చెల్లింపు పద్ధతులు',
    paymentMethodHint:
      'కస్టమర్ చెల్లించిన విధానాన్ని ఎంచుకోండి. చెల్లింపును నమోదు చేసినప్పుడు ఈ వివరాలు ఆర్డర్‌కు జతచేయబడతాయి.',
    paymentSnapshot: 'చెల్లింపు స్థితి',
    paymentSnapshotHint: 'ఈ కాలంలోని ఆర్డర్లు లేదా చెల్లింపులు మారినప్పుడు ఈ నమూనా గణాంకాలు వెంటనే నవీకరించబడతాయి.',
    paidOrderCount: 'పూర్తిగా చెల్లించిన ఆర్డర్లు',
    openPaymentCount: 'చెల్లింపు మిగిలిన ఆర్డర్లు',
    metricsSummary: 'సారాంశ గణాంకాలు',
    businessTimeZone: 'సమయ మండలం',
    statsRange: 'గణాంకాల కాలం',
    rangeToday: 'ఈ రోజు',
    rangeYesterday: 'నిన్న',
    range3Days: 'గత 3 రోజులు',
    range7Days: 'గత 7 రోజులు',
    range14Days: 'గత 14 రోజులు',
    range30Days: 'గత 30 రోజులు',
    range90Days: 'గత 90 రోజులు',
    range1Year: 'గత 1 సంవత్సరం',
    range2Years: 'గత 2 సంవత్సరాలు',
    rangeCustom: 'తేదీలను ఎంచుకోండి',
    orderCalendar: 'ఆర్డర్ల క్యాలెండర్',
    previousMonth: 'మునుపటి నెల',
    nextMonth: 'తదుపరి నెల',
    noOrdersOnDate: 'ఈ తేదీకి ఆర్డర్లు లేవు.',
    footerShop: 'దుకాణం',
    footerManage: 'నిర్వహణ',
    footerFollowUs: 'మమ్మల్ని అనుసరించండి',
    dateFrom: 'ప్రారంభ తేదీ',
    dateTo: 'ముగింపు తేదీ',
    paidSales: 'చెల్లించిన అమ్మకాలు',
    totalSales: 'మొత్తం అమ్మకాలు',
    totalOrders: 'ఆర్డర్ల సంఖ్య',
    totalSpent: 'మొత్తం ఖర్చు',
    rangeError: 'సరైన తేదీ పరిధిని ఎంచుకోండి.',
    noSalesInRange: 'ఈ తేదీ పరిధిలో చెల్లించిన అమ్మకాలు లేవు.',
    noOrdersInRange: 'ఈ తేదీ పరిధిలో ఆర్డర్లు లేవు.',
    preferenceSaveFailed: 'ఎంపికను ఈ పరికరంలో సేవ్ చేయలేకపోయాం.',
    storeName: 'దుకాణం పేరు',
    settingsIntro: 'దుకాణం ప్రొఫైల్, యాప్ ఎంపికలను ఒకే చోట నిర్వహించండి.',
    settingsPreferences: 'మీ అనుభవాన్ని మార్చుకోండి',
    storeProfile: 'దుకాణ ప్రొఫైల్',
    storeProfileDescription: 'ఈ నమూనా దుకాణం అంతటా కనిపించే పేరును మార్చండి.',
    previewWorkspace: 'ప్రివ్యూ వర్క్‌స్పేస్',
    sampleOrders: 'నమూనా ఆర్డర్లు',
    storeNameSaved: 'దుకాణం పేరు ఈ ప్రివ్యూలో భద్రపరచబడింది.',
    ordersCount: '{{count}} ఆర్డర్లు',
    staffActive: 'క్రియాశీలం',
    staffInactive: 'నిష్క్రియం',
    activateStaff: 'సక్రియం చేయండి',
    deactivateStaff: 'నిష్క్రియం చేయండి',
    feedback: 'రేటింగ్‌లు, అభిప్రాయం',
    customerFeedback: 'కస్టమర్ సమీక్షలు',
    downloadApp: 'మొబైల్ యాప్',
    downloadOn: 'ఇక్కడ డౌన్‌లోడ్ చేయండి',
    getItOn: 'ఇక్కడ పొందండి',
    mobileAppComingSoon: 'యాప్ స్టోర్‌లలో త్వరలో అందుబాటులోకి వస్తుంది.',
    mobileAppUnavailable: 'మొబైల్ యాప్ ఇంకా ప్రచురించలేదు. విడుదల తర్వాత డౌన్‌లోడ్ లింకులు ఇక్కడ కనిపిస్తాయి.',
    averageRating: 'సగటు రేటింగ్',
    reviewCount: '{{count}} సమీక్షలు',
    ratingBreakdown: 'రేటింగ్ వివరాలు',
    ratingPrompt: 'మీ రేటింగ్ ఎంచుకోండి',
    ratingChoice: '{{rating}} స్టార్ రేటింగ్',
    writeFeedback: 'మీ అనుభవాన్ని పంచుకోండి',
    feedbackAbout: 'ఏ విషయం గురించి?',
    storeFeedback: 'దుకాణ అనుభవం',
    feedbackName: 'పేరు (ఐచ్ఛికం)',
    feedbackComment: 'మీ అభిప్రాయం',
    feedbackCommentPlaceholder: 'మీకు నచ్చిన విషయం చెప్పండి',
    submitFeedback: 'అభిప్రాయం పంపండి',
    feedbackSubmitted: 'మీ నమూనా అభిప్రాయం ప్రివ్యూలో చేర్చబడింది.',
    feedbackGuest: 'ప్రివ్యూ కస్టమర్',
    recentFeedback: 'ఇటీవలి సమీక్షలు',
    markReviewed: 'సమీక్షించినట్లు గుర్తించండి',
    markUnreviewed: 'కొత్తదిగా గుర్తించండి',
    feedbackStatusNew: 'కొత్తది',
    feedbackStatusReviewed: 'చూశారు',
    noFeedback: 'ఇంకా అభిప్రాయాలు లేవు.',
    intro: 'కస్టమర్‌లు, దుకాణం కోసం సులభంగా ఉపయోగించగల నమూనా భాగాలు.',
    previewNotice:
      'ప్రివ్యూ మాత్రమే: వస్తువులు, కస్టమర్లు, ఆర్డర్లు, స్టాక్, ధరలు, అభిప్రాయాలు నమూనా డేటా. చర్యలు ఈ ప్రివ్యూలోనే ఉంటాయి; నిజమైన దుకాణాన్ని ప్రభావితం చేయవు.',
    sectionTokens: 'రంగుల నమూనాలు',
    sectionButtons: 'బటన్లు, చిహ్నాలు',
    sectionInputs: 'వివరాలు, పరిమాణం',
    sectionProductStatus: 'వస్తువు, ఆర్డర్ స్థితి',
    sectionPickup: 'తీసుకెళ్లే సమయం',
    sectionStates: 'లోడ్, ఖాళీ, పొరపాటు సందేశాలు',
    tokenPrimary: 'ప్రధాన ఆకుపచ్చ',
    tokenAccent: 'పసుపు',
    tokenSurface: 'తెలుపు',
    tokenBackground: 'లేత నేపథ్యం',
    tokenError: 'ముఖ్యమైన పొరపాటు',
    tokenBodyHelp: 'వచనం స్పష్టంగా కనిపించేలా ఉంటుంది.',
    primaryButtonNotice: 'ప్రధాన బటన్ నమూనాను ఎంచుకున్నారు.',
    secondaryButtonNotice: 'వివరాల బటన్ నమూనాను ఎంచుకున్నారు.',
    removeSample: 'నమూనాను తొలగించండి',
    unavailableHelp: 'ఈ నమూనా బటన్ అందుబాటులో లేదు.',
    ready: 'తీసుకెళ్లడానికి సిద్ధం',
    attention: 'దృష్టి పెట్టండి',
    productPlaceholder: 'నమూనా పేరు నమోదు చేయండి',
    sampleProductName: 'బొరుగుల నమూనా వస్తువు',
    sampleProductDescription: 'నమూనా సమాచారం మాత్రమే. ఇది నిజమైన దుకాణ వస్తువు కాదు.',
    priceExample: 'ధర చూపించే నమూనా',
    photoPlaceholder: 'వస్తువు ఫోటో అందుబాటులో లేదు',
    photoPlaceholderAlt: 'వస్తువు ఫోటో అందుబాటులో లేదు.',
    sampleQuantity: 'నమూనా పరిమాణం',
    packUnit: 'ప్యాకెట్',
    previewAvailability: 'నమూనా లభ్యత',
    pendingStatus: 'నిర్ధారణ కోసం వేచి ఉంది',
    failedStatus: 'పూర్తి కాలేదు',
    unknownStatus: 'స్థితి లేదు',
    loadingLabel: 'నమూనా వివరాలు లోడ్ అవుతున్నాయి',
    emptyTitle: 'ఇంకా ఏమీ లేదు',
    emptyDescription: 'వివరాలు అందుబాటులోకి వచ్చినప్పుడు ఇక్కడ కనిపిస్తాయి.',
    emptyAction: 'అందుబాటులో ఉన్నవి చూడండి',
    errorTitle: 'లోడ్ చేయలేకపోయాం',
    errorMessage: 'నమూనా తెరవలేదు. మళ్లీ ప్రయత్నించండి.',
    retryNotice: 'మళ్లీ ప్రయత్నించే నమూనాను ఎంచుకున్నారు.',
    emptyActionNotice: 'అందుబాటులో ఉన్నవి చూసే నమూనాను ఎంచుకున్నారు.',
    dialogTitle: 'ఈ నమూనాను తొలగించాలా?',
    dialogDescription: 'ఇది నమూనా సందేశాన్ని మాత్రమే మూసివేస్తుంది. దుకాణ వివరాలు మారవు.',
    dialogConfirm: 'నమూనాను నిర్ధారించండి',
    dialogNotice: 'నమూనా నిర్ధారణ పూర్తయింది.',
  },
};

const en: LocaleDictionary = {
  app: {
    customerOrdering: 'Customer ordering',
    welcome: 'Welcome to Sri Lakshmi Mudi Mill',
    storefrontHeadline: 'Fresh Mudi, made simple',
    storefrontDescription: 'Browse products, choose a quantity, and request a pickup.',
    imageUseNote: 'Serving inspiration only — photos do not show store packaging.',
  },
  navigation: {
    home: 'Home',
    settings: 'Settings',
    designSystem: 'Design preview',
  },
  language: {
    choose: 'Choose your language',
    label: 'Language',
    help: 'Choose the language you prefer.',
    savedOnDevice: 'Your language choice is saved on this device.',
    profileNotConnected: 'Saved on this device. Profile sync is currently unavailable.',
    profileConnected: 'Your language choice is also saved to your profile.',
    profileSyncFailed: 'The language could not be saved to your profile. Please try again.',
    saveFailed: 'The language choice could not be saved. Please try again.',
    selected: 'selected',
  },
  actions: {
    continue: 'Continue',
    viewDetails: 'View details',
    backToStart: 'Back to start',
    viewDesignSystem: 'View design preview',
    save: 'Save',
    retry: 'Try again',
    confirm: 'Confirm',
    cancel: 'Cancel',
    unavailable: 'Unavailable',
  },
  fields: {
    productName: 'Product name',
    phoneNumber: 'Phone number',
    quantity: 'Quantity',
    pickupWindow: 'Pickup window',
    pickupDate: 'Pickup date',
    pickupStartTime: 'Start time',
    pickupEndTime: 'End time',
  },
  validation: {
    required: 'Enter this information.',
    phoneNumber: 'Enter a valid phone number.',
    generic: 'Please try again.',
  },
  help: {
    productName: 'Enter the name of the item you want.',
    phoneNumber: 'Choose your country code and enter your phone number.',
    pickupWindow: 'Choose the date and time for pickup.',
    language: 'You can change this later in Settings.',
  },
  orderStatus: {
    requested: 'Requested',
    accepted: 'Accepted',
    preparing: 'Preparing',
    ready: 'Ready for pickup',
    collected: 'Collected',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
  },
  accessibility: {
    languageSelector: 'Language selection list',
    countryCodeSelector: 'Country calling code',
    themeSelector: 'Choose a theme',
    increaseQuantity: 'Increase quantity',
    decreaseQuantity: 'Decrease quantity',
    retry: 'Try again',
    navigation: 'Main navigation',
  },
  audio: {
    readAloud: 'Read aloud',
    stopReading: 'Stop reading',
    unavailable: 'Read-aloud support will be available later.',
  },
  settings: {
    title: 'Settings',
    description: 'Choose the app language, colour theme, and voice guidance.',
    theme: 'Colour theme',
    lightTheme: 'Light mode',
    spiceTheme: 'Spice market',
    darkTheme: 'Dark mode',
    themeSaveFailed: 'Could not save the theme on this device.',
    voiceGuidance: 'Voice guidance',
    voiceGuidanceEnabled: 'Voice guidance is on',
    voiceGuidanceDisabled: 'Voice guidance is off',
  },
  auth: {
    title: 'Sign in',
    customerSignIn: 'Customer',
    staffSignIn: 'Staff or owner',
    phoneOtp: 'Sign in with phone',
    emailPassword: 'Sign in with email',
    sendCode: 'Send verification code',
    verifyCode: 'Verify code',
    verificationCode: 'Verification code',
    codeSent: 'A code was sent to your phone.',
    email: 'Email',
    password: 'Password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    signIn: 'Sign in',
    createAccount: 'Create account',
    dontHaveAccount: "Don't have an account?",
    alreadyHaveAccount: 'Already have an account?',
    or: 'OR',
    socialSignInOrSignUp: 'Sign up or sign in with a social account',
    continueWithProvider: 'Continue with {{provider}}',
    signupAccessNote:
      'Creating an account does not grant dashboard access. Staff access needs a shop-owner invitation; owner access must be provisioned by an administrator.',
    phoneVerificationRequired: 'Verify your phone number before saving your profile.',
    phoneVerified: 'Phone number verified.',
    confirmPassword: 'Confirm password',
    accountCreated:
      'If the account can be created, check your inbox for a confirmation link. Staff access needs a shop-owner invitation; owner access must be provisioned by an administrator.',
    passwordMismatch: 'Passwords do not match.',
    passwordTooShort: 'Use a password with at least 8 characters.',
    recoverPassword: 'Recover password',
    recoverySent: 'A password recovery link was sent.',
    onboardingTitle: 'Add your details',
    fullName: 'Full name',
    addressOptional: 'Address (optional)',
    addressLine1: 'Street address',
    addressLine2: 'Additional address',
    locality: 'Locality',
    city: 'City',
    state: 'State',
    postalCode: 'Postal code',
    deliveryNotes: 'Delivery notes',
    saveProfile: 'Save profile',
    signOut: 'Sign out',
    signOutFailed: 'Could not sign out.',
    profileSaved: 'Your details have been saved.',
    inviteOnly: 'Shop staff accounts are available by invitation only.',
    invitePending: 'Your shop account invitation is not active yet.',
    shopAddressUnavailable: 'Shop setup is required to save an address.',
    customerAccount: 'Customer account',
    staffDashboard: 'Staff dashboard',
    ownerDashboard: 'Owner dashboard',
    updatePassword: 'Update password',
    loading: 'Loading…',
  },
  tenant: {
    shopLabel: 'Store',
    chooseShop: 'Choose a store',
    applyForOwnership: 'Apply to register your store',
    storeName: 'Store name',
    storeCity: 'City',
    supportPhone: 'Support phone',
    submitApplication: 'Submit application',
    applicationSubmitted: 'Your application was submitted.',
    applicationPending: 'Your application is under review.',
    applicationApproved: 'Your application was approved.',
    applicationRejected: 'Your application was declined.',
    acceptInvitation: 'Accept staff invitation',
    invitationAccepted: 'Staff invitation accepted.',
    pickupEnabled: 'Accept pickup orders',
    openingTime: 'Opening time',
    closingTime: 'Closing time',
    pickupDays: 'Pickup days',
    pickupWindowMinutes: 'Pickup window (minutes)',
    minimumAdvanceNotice: 'Minimum advance notice (minutes)',
    timezone: 'Time zone',
    shopSettings: 'Store settings',
  },
  dashboard: {
    title: 'Shop dashboard',
    overviewBannerTitle: 'A clear view of your shop',
    overviewBannerDescription: 'Review sales, orders, and stock to see what needs attention first.',
    paidSalesToday: 'Paid sales today',
    requestedOrders: 'Orders awaiting decision',
    activeOrders: 'Accepted/preparing orders',
    readyOrders: 'Ready for pickup',
    lowStockProducts: 'Low-stock products',
    unpaidOrders: 'Unpaid/partially paid orders',
    recentOrders: 'Recent orders',
    pickupSchedule: "Today's pickup schedule",
    inventorySummary: 'Inventory summary',
    quickActions: 'Quick actions',
    staffAdministration: 'Staff administration',
    staffNoPermissions:
      'No staff permissions are assigned to your account. Contact the shop owner.',
    staffNoDashboardAccess: 'Dashboard metrics are not available with your assigned permissions.',
    noRecentOrders: 'No recent orders.',
    noPickupSchedule: 'There are no pickups scheduled for today.',
    accessDenied: 'You do not have permission for this section.',
    notifications: 'Notifications',
    signInForNotifications: 'Sign in to view your notifications.',
    markAllRead: 'Mark all as read',
    noNotifications: 'No new notifications.',
    translationUnavailable: 'Translation unavailable.',
  },
  catalog: {
    title: 'Browse products',
    refresh: 'Refresh products',
    search: 'Search products',
    searchHelp: 'Search by product name.',
    allCategories: 'All categories',
    noProducts: 'No products found',
    noProductsHelp: 'Try another search or choose a different category.',
    loading: 'Loading products…',
    errorTitle: 'Products could not be loaded',
    retry: 'Retry',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    page: 'Page',
    viewProduct: 'View product details',
    productDetails: 'Product details',
    chooseUnit: 'Choose a pack or unit',
    quantity: 'How many?',
    estimatedTotal: 'Estimated total',
    availabilityEstimate:
      'This is a recent stock estimate, not a reservation. The shop confirms availability when an order is reviewed.',
    imageUnavailable: 'Product photo unavailable',
    minimumOrder: 'Minimum order',
    maximumOrder: 'Maximum order',
    notFound: 'This product is not available.',
    shopNotConfigured: 'Shop details must be configured before products can be shown.',
    baseUnit: {
      gram: 'g',
      piece: 'pieces',
    },
    status: {
      available: 'Available',
      lowStock: 'Low stock',
      outOfStock: 'Out of stock',
      untracked: 'Stock not tracked',
      unknown: 'Availability not confirmed',
    },
  },
  orderRequest: {
    addToOrder: 'Add to order',
    adding: 'Adding…',
    title: 'Review your order',
    loading: 'Loading order details…',
    empty: 'Your order has no products',
    emptyHelp: 'Choose products to review your order.',
    browseProducts: 'Browse products',
    removeItem: 'Remove',
    pickupDate: 'Pickup date',
    pickupWindow: 'Pickup window',
    chooseDate: 'Choose a date',
    chooseWindow: 'Choose a pickup time',
    noWindows: 'No pickup times are available on this date. Choose another date.',
    customerNote: 'Note for the shop',
    customerNoteOptional: 'Optional.',
    items: 'Products',
    estimatedTotal: 'Estimated total',
    estimateUnavailable: 'The estimate is unavailable. Check the quantities and try again.',
    confirmedTotal: 'Order total',
    submit: 'Request this order',
    submitting: 'Sending request…',
    schedulingUnavailable: 'Pickup hours have not been set up by the shop yet.',
    unavailableProduct: 'This product or selling unit is no longer available.',
    invalidQuantity: 'A product quantity does not meet its order limits.',
    submissionError: 'The order request could not be sent. Review the details and try again.',
    confirmationTitle: 'Order request sent',
    orderReference: 'Order reference',
    tracking: 'Order status',
    trackOrder: 'Track this order',
    notFound: 'This order could not be found.',
    pickupDetails: 'Pickup details',
  },
  customerProfile: {
    title: 'My account',
    profile: 'My details',
    saveProfile: 'Save details',
    saving: 'Saving…',
    profileSaved: 'Your details were saved.',
    profileFailed: 'Your details could not be saved.',
    phoneVerified: 'Phone number verified',
    phoneUnverified: 'Phone number is not verified yet',
    addresses: 'Addresses',
    addAddress: 'Add address',
    editAddress: 'Edit address',
    addressLabel: 'Address name',
    addressLine1: 'House number and street',
    addressLine2: 'Additional address',
    locality: 'Area',
    city: 'City',
    state: 'State',
    postalCode: 'PIN code',
    deliveryNotes: 'Directions for reaching you',
    defaultAddress: 'Default address',
    makeDefault: 'Make default address',
    saveAddress: 'Save address',
    deleteAddress: 'Delete address',
    noAddresses: 'No addresses have been added.',
    addressSaved: 'Address saved.',
    addressDeleted: 'Address deleted.',
    orderHistory: 'My orders',
    noOrders: 'Your orders will appear here.',
    reorder: 'Order again',
    reorderConfirm: 'Replace your current order list with these products?',
    support: 'Contact the shop',
    contactShop: 'Call the shop',
    supportUnavailable: 'The shop contact number is not available yet.',
    customerSearch: 'Search customers by name or verified phone',
    customerSearchHelp: 'Enter part of a name or verified phone number.',
    searchCustomers: 'Search customers',
    noCustomers: 'No customers found.',
    verifiedPhone: 'Verified phone',
    unverifiedPhone: 'Unverified phone',
    internalNotes: 'Internal shop notes',
    addNote: 'Save note',
    notePlaceholder: 'Internal note about this customer',
    noteSaved: 'Note saved.',
    noNotes: 'There are no internal notes.',
    ordersUnavailable: 'You do not have permission to view order history.',
    paymentsUnavailable: 'You do not have permission to view payment details.',
    paymentSummary: 'Payment summary',
    paid: 'Paid',
    due: 'Due',
    customerNotFound: 'Customer not found.',
    loading: 'Loading account details…',
    loadError: 'Account details could not be loaded.',
    retry: 'Try again',
  },
  orderManagement: {
    title: 'Order management',
    description: 'Review requests, reserve stock, and update order progress.',
    loading: 'Loading orders…',
    loadError: 'Orders could not be loaded.',
    retry: 'Try again',
    shopNotConfigured: 'The shop is not configured. Please try again.',
    refresh: 'Refresh orders',
    pickupDate: 'Pickup date',
    status: 'Order status',
    allStatuses: 'All statuses',
    applyFilters: 'Apply filters',
    moreActions: 'More actions',
    empty: 'No orders found',
    emptyDescription: 'There are no orders for the selected date or status.',
    orderReference: 'Order reference',
    customer: 'Customer',
    items: 'Products',
    pickup: 'Pickup time',
    total: 'Total',
    stockAvailability: 'Stock availability',
    requestedQuantity: 'Required quantity',
    availableQuantity: 'Available to sell',
    notTracked: 'Stock is not tracked for this product.',
    accept: 'Accept order',
    reject: 'Reject order',
    prepare: 'Start preparing',
    markReady: 'Mark ready for pickup',
    collect: 'Mark as collected',
    cancelOrder: 'Cancel order',
    reasonForChange: 'Reason (required to reject or cancel)',
    reasonRequired: 'Enter a reason to continue.',
    confirmTitle: 'Change this order status?',
    confirmDescription: 'This change affects the order status and its stock reservation.',
    confirmAction: 'Confirm',
    dismiss: 'Go back',
    transitionFailed: 'The order status could not be changed.',
    retryAction: 'Retry this change',
    transitionSucceeded: 'Order status updated.',
  },
  fulfilment: {
    title: 'Pickup orders',
    description: 'Manage preparation, record payments, and hand over orders.',
    search: 'Search by order number or phone',
    searchHelp: 'Enter an order number or customer phone number.',
    noPermissionOrders: 'You do not have permission to view this shop’s orders.',
    noPermissionCustomers: 'Customer-view permission is required for fulfilment details.',
    noManageOrders: 'You do not have permission to change order status.',
    noManagePayments: 'You do not have permission to record payments.',
    verifyItems: 'I verified every item and quantity in this order.',
    partialCollectionUnsupported:
      'Partial collection is not supported. Hand over the complete order only.',
    collectAll: 'Hand over full order',
    collectionSucceeded: 'Order handed over.',
    timeline: 'Status history',
    readyAt: 'Marked ready',
    receipt: 'Receipt',
    printReceipt: 'Print receipt',
    shareReceipt: 'Share receipt',
    receiptTitle: 'Order receipt',
    paymentSummary: 'Payment summary',
    paidSoFar: 'Paid so far',
    balanceDue: 'Balance due',
    noPayments: 'No payments recorded.',
    paymentAccessUnavailable: 'You do not have permission to view payment details.',
    recordPayment: 'Record payment',
    amount: 'Amount (INR)',
    method: 'Payment method',
    status: 'Payment status',
    reference: 'Payment reference',
    referenceOptional: 'Optional',
    savePayment: 'Save payment',
    savingPayment: 'Saving…',
    paymentSaved: 'Payment recorded.',
    paymentFailed: 'Payment could not be recorded.',
    cash: 'Cash',
    upi: 'UPI',
    other: 'Other',
    pending: 'Pending',
    completed: 'Completed',
    failed: 'Failed',
    refunded: 'Refunded',
    partially_refunded: 'Partially refunded',
  },
  payments: {
    title: 'Payment reconciliation',
    description: 'Review recorded payments, refunds, and corrections.',
    loading: 'Loading payment history…',
    errorTitle: 'Payment history could not be loaded',
    retry: 'Try again',
    refresh: 'Refresh payments',
    live: 'Live',
    reconnecting: 'Reconnecting',
    lastUpdated: 'Last updated',
    searchActivity: 'Search payment activity',
    searchActivityPlaceholder: 'Search by order, customer, or reference',
    filterActivity: 'Activity type',
    allActivity: 'All activity',
    paymentsOnly: 'Payments',
    adjustmentsOnly: 'Refunds and corrections',
    noMatchingEntries: 'No activity matches these filters.',
    noMatchingEntriesDescription: 'Try a different search term or activity type.',
    empty: 'No payment activity yet.',
    activity: 'Recent activity',
    activityLimit: 'Showing the latest 100 entries; totals above cover all payment history.',
    collectedPaise: 'Gross collected',
    cashCollectedPaise: 'Cash collected',
    upiCollectedPaise: 'UPI collected',
    otherCollectedPaise: 'Other methods',
    refundedPaise: 'Refunds',
    correctionCreditsPaise: 'Correction credits',
    correctionDebitsPaise: 'Correction debits',
    netCollectedPaise: 'Net collected',
    completedPaymentCount: 'Completed payments',
    customer: 'Customer',
    order: 'Order',
    paidAt: 'Paid at',
    recordedAt: 'Recorded at',
    recordedBy: 'Recorded by',
    reference: 'Reference',
    note: 'Note',
    adjustmentNote: 'Reason for refund or correction',
    addAdjustment: 'Record refund / correction',
    saveAdjustment: 'Record adjustment',
    savingAdjustment: 'Recording…',
    adjustmentSaved: 'Refund or correction recorded.',
    adjustmentFailed: 'Refund or correction could not be recorded.',
    adjustmentType: 'Action',
    direction: 'Balance effect',
    amount: 'Amount (INR)',
    method: 'Method',
    refund: 'Refund',
    correction: 'Correction',
    debit: 'Decrease',
    credit: 'Increase',
    reason: 'Reason',
    noEntries: 'No adjustments have been recorded for this payment.',
    revenueTiming:
      'Collected totals include completed payments by their paid timestamps. Order acceptance is not revenue.',
    state: {
      unpaid: 'Unpaid',
      partially_paid: 'Partially paid',
      paid: 'Paid',
      partially_refunded: 'Partially refunded',
      refunded: 'Refunded',
    },
  },
  finances: {
    title: 'Purchases, expenses, and reports',
    description: 'Record purchases, receive stock, manage expenses, and review business reports.',
    loading: 'Loading financial information…',
    errorTitle: 'Financial information could not be loaded',
    retry: 'Try again',
    refresh: 'Refresh financial information',
    accessDenied: 'You do not have permission to view financial or inventory information.',
    purchaseTitle: 'Record a stock purchase',
    purchaseDescription:
      'Save a purchase as a draft first. Choose “Receive stock” to add it to inventory.',
    supplier: 'Supplier',
    purchaseDate: 'Purchase date',
    invoiceReference: 'Invoice / reference',
    note: 'Note',
    product: 'Product',
    unit: 'Unit',
    quantity: 'Quantity',
    unitCost: 'Cost per canonical unit (INR)',
    unitCostHelp: 'For example, ₹60 per kilogram is ₹0.06 per gram.',
    addItem: 'Add another product',
    removeItem: 'Remove product',
    saveDraft: 'Save purchase draft',
    savingDraft: 'Saving draft…',
    draftSaved: 'Purchase draft saved.',
    receiveStock: 'Receive stock',
    receivingStock: 'Receiving stock…',
    purchaseReceived: 'Stock received into inventory.',
    cancelDraft: 'Cancel draft',
    purchaseCancelled: 'Purchase draft cancelled.',
    purchaseList: 'Recent purchases',
    noPurchases: 'No purchases have been recorded.',
    draft: 'Draft',
    received: 'Received',
    cancelled: 'Cancelled',
    expensesTitle: 'Record an expense',
    expenseTitle: 'Expense description',
    category: 'Expense category',
    rent: 'Rent',
    utilities: 'Utilities',
    transport: 'Transport',
    supplies: 'Supplies',
    wages: 'Wages',
    otherCategory: 'Other expense',
    amount: 'Amount (INR)',
    expenseDate: 'Expense date',
    method: 'Payment method',
    cash: 'Cash',
    upi: 'UPI',
    other: 'Other',
    receipt: 'Receipt file',
    receiptOptional: 'Receipt is optional',
    receiptHelp: 'JPG, PNG, or PDF; maximum 5 MB.',
    saveExpense: 'Record expense',
    savingExpense: 'Recording expense…',
    expenseSaved: 'Expense recorded.',
    receiptUploadFailed: 'Expense saved, but its receipt was not attached. Please retry.',
    retryReceipt: 'Retry receipt upload',
    viewReceipt: 'View receipt',
    noExpenses: 'No expenses have been recorded.',
    recordedBy: 'Recorded by account',
    reportsTitle: 'Business reports',
    today: 'Today',
    week: 'This week',
    month: 'This month',
    year: 'This year',
    custom: 'Choose dates',
    startDate: 'Start date',
    lastIncludedDate: 'Last included date',
    exclusiveEndHelp:
      'The selected end date is included. The database uses the start of the following day as the exclusive boundary.',
    runReport: 'Run report',
    runningReport: 'Running report…',
    exportCsv: 'Download CSV',
    generatedAt: 'Report generated',
    orderCount: 'Order count',
    salesRevenue: 'Sales from collected orders',
    collected: 'Payments collected',
    cashCollected: 'Cash collected',
    upiCollected: 'UPI collected',
    otherCollected: 'Other payments collected',
    refunds: 'Refunds',
    netSales: 'Sales after refunds',
    outstanding: 'Outstanding balance',
    stockPurchases: 'Received stock purchases',
    operatingExpenses: 'Operating expenses',
    estimatedCogs: 'Estimated cost of goods sold',
    estimatedGrossProfit: 'Estimated gross profit',
    estimatedNetProfit: 'Estimated net profit',
    profitUnavailable:
      'Some sold products have no recorded purchase cost. Profit cannot be calculated.',
    profitEstimateNote:
      'Profit is an estimate using weighted-average recorded costs from received purchases. Unrecorded opening stock costs may be missing.',
    costCoverageRecorded:
      'Recorded purchase costs exist for all sold products; profit is still an estimate.',
    costCoverageIncomplete:
      'Some sold products have no recorded purchase cost; profit is unavailable.',
    productSales: 'Sales by product',
    productName: 'Product',
    quantitySold: 'Quantity sold',
    salesAmount: 'Sales amount',
    emptyReport: 'There are no sales or orders for these dates.',
  },
  inventory: {
    title: 'Inventory management',
    description: 'Manage products, current stock, and stock movements.',
    loading: 'Loading inventory…',
    errorTitle: 'Inventory could not be loaded',
    retry: 'Try again',
    shopNotConfigured: 'The shop is not configured. Please try again.',
    accessDenied: 'Your account does not have permission to view inventory.',
    refresh: 'Refresh inventory',
    search: 'Search products',
    searchHelp: 'Search by product name.',
    allCategories: 'All categories',
    lowStockOnly: 'Show low-stock products only',
    lowStockAlerts: 'Low-stock alerts',
    noProducts: 'No products found',
    notRecorded: 'Stock not recorded',
    notTracked: 'Stock is not tracked',
    onHand: 'On hand',
    reserved: 'Reserved for orders',
    available: 'Available to sell',
    lowStockThreshold: 'Low-stock threshold',
    lowStock: 'Low stock',
    archived: 'Archived',
    editProduct: 'Edit product',
    newProduct: 'New product',
    archiveProduct: 'Archive product',
    archiveConfirmation:
      'This product will no longer appear to customers. Its stock history will remain.',
    archiveConfirmed: 'Product archived.',
    productName: 'Product name',
    descriptionField: 'Description',
    category: 'Category',
    baseUnit: 'Canonical unit',
    minimumOrder: 'Minimum order quantity',
    maximumOrder: 'Maximum order quantity',
    stockTracked: 'Track stock',
    sellingUnits: 'Selling units',
    unitCode: 'Unit code',
    unitName: 'Unit name',
    baseQuantityPerUnit: 'Base quantity per unit',
    priceRupees: 'Price (₹)',
    active: 'Available for sale',
    addUnit: 'Add another unit',
    saveProduct: 'Save product',
    savingProduct: 'Saving…',
    productSaved: 'Product saved.',
    productSaveError: 'The product could not be saved.',
    stockMovement: 'Record a stock movement',
    chooseProduct: 'Choose a product',
    chooseUnit: 'Choose a unit',
    quantity: 'Quantity',
    direction: 'Movement',
    stockIn: 'Add stock',
    stockOut: 'Remove stock',
    reason: 'Reason',
    adjustment: 'Adjustment',
    waste: 'Waste',
    damage: 'Damage',
    correction: 'Correction',
    purchase: 'Purchase',
    sale: 'Sale',
    return: 'Return',
    orderReservation: 'Order reservation',
    orderRelease: 'Order reservation release',
    supplier: 'Supplier',
    unitCostRupeesPerBase: 'Cost per canonical unit (₹)',
    unitCostHelp: 'Example: ₹60 per kilogram is ₹0.06 per gram.',
    note: 'Note',
    recordMovement: 'Record movement',
    receivePurchase: 'Receive purchase',
    savingMovement: 'Saving…',
    movementSaved: 'Stock movement recorded.',
    purchaseReceived: 'Purchase added to stock.',
    movementFailed: 'The stock movement could not be recorded.',
    purchaseFailed: 'The purchase could not be recorded.',
    history: 'Recent stock history',
    emptyHistory: 'No stock movements have been recorded yet.',
    actorUnknown: 'Name unavailable',
  },
  demo: {
    title: 'Design system',
    workspaceTitle: 'Interactive app preview',
    customerArea: 'For customers',
    storeArea: 'Manage your store',
    whatsappContact: 'Contact on WhatsApp',
    whatsappNotConfigured: 'WhatsApp contact is not configured in this preview yet.',
    pages: {
      storefront: {
        title: 'Shop products',
        description: 'Browse the available mudi and snacks, then add what you need to your cart.',
      },
      cart: {
        title: 'Your cart',
        description: 'Check quantities and the estimated total before sending a pickup request.',
      },
      myOrders: {
        title: 'My orders',
        description: 'Follow order progress, pickup dates, and payment status.',
      },
      overview: {
        title: 'Store overview',
        description: 'Review sales, order activity, and low stock for the dates you choose.',
      },
      orders: {
        title: 'Orders',
        description: 'Review new requests and update each order through pickup.',
      },
      inventory: {
        title: 'Products & stock',
        description: 'Check product prices and available stock at a glance.',
      },
      customers: {
        title: 'Customers',
        description: 'Find customers and review their order history and totals.',
      },
      feedback: {
        title: 'Customer reviews',
        description: 'Read customer ratings and comments in one place.',
      },
      payments: {
        title: 'Payments',
        description: 'See which orders are paid and which still have a balance.',
      },
      reports: {
        title: 'Sales & expenses',
        description: 'Compare sales and recorded expenses over the dates you choose.',
      },
      staff: {
        title: 'Team',
        description: 'Review team members and update their active status.',
      },
      settings: {
        title: 'Settings',
        description: 'Choose the language and colour theme, and update the preview store name.',
      },
    },
    openWorkspace: 'Open full app preview',
    previewLabel: 'Sample preview',
    paymentMethods: 'Payment methods',
    paymentMethodHint:
      'Choose how the customer paid. This method is saved with the order when you record its payment.',
    paymentSnapshot: 'Payment status',
    paymentSnapshotHint:
      'These sample metrics update as orders or payment records change in this date range.',
    paidOrderCount: 'Fully paid orders',
    openPaymentCount: 'Orders with payment due',
    metricsSummary: 'Summary metrics',
    businessTimeZone: 'Time zone',
    statsRange: 'Stats period',
    rangeToday: 'Today',
    rangeYesterday: 'Yesterday',
    range3Days: 'Last 3 days',
    range7Days: 'Last 7 days',
    range14Days: 'Last 14 days',
    range30Days: 'Last 30 days',
    range90Days: 'Last 90 days',
    range1Year: 'Last 1 year',
    range2Years: 'Last 2 years',
    rangeCustom: 'Choose dates',
    orderCalendar: 'Order calendar',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    noOrdersOnDate: 'No orders on this date.',
    footerShop: 'Shop',
    footerManage: 'Manage',
    footerFollowUs: 'Follow our shop',
    dateFrom: 'Start date',
    dateTo: 'End date',
    paidSales: 'Paid sales',
    totalSales: 'Total sales',
    totalOrders: 'Orders',
    totalSpent: 'Total spent',
    rangeError: 'Choose a valid date range.',
    noSalesInRange: 'No paid sales in this date range.',
    noOrdersInRange: 'No orders in this date range.',
    preferenceSaveFailed: 'Could not save this selection on your device.',
    storeName: 'Store name',
    settingsIntro: 'Manage your store profile and workspace preferences in one place.',
    settingsPreferences: 'Personalize your experience',
    storeProfile: 'Store profile',
    storeProfileDescription: 'Change the name shown across this preview.',
    previewWorkspace: 'Preview workspace',
    sampleOrders: 'Sample orders',
    storeNameSaved: 'Store name saved in this preview.',
    ordersCount: '{{count}} orders',
    staffActive: 'Active',
    staffInactive: 'Inactive',
    activateStaff: 'Activate',
    deactivateStaff: 'Deactivate',
    feedback: 'Ratings & feedback',
    customerFeedback: 'Customer reviews',
    downloadApp: 'Get the mobile app',
    downloadOn: 'Download on the',
    getItOn: 'Get it on',
    mobileAppComingSoon: 'Coming soon to app stores.',
    mobileAppUnavailable:
      'The mobile app is not published yet. Download links will appear here after launch.',
    averageRating: 'Average rating',
    reviewCount: '{{count}} reviews',
    ratingBreakdown: 'Rating breakdown',
    ratingPrompt: 'Choose your rating',
    ratingChoice: '{{rating}} star rating',
    writeFeedback: 'Share your experience',
    feedbackAbout: 'What is this feedback about?',
    storeFeedback: 'Store experience',
    feedbackName: 'Name (optional)',
    feedbackComment: 'Your feedback',
    feedbackCommentPlaceholder: 'What did you like?',
    submitFeedback: 'Submit feedback',
    feedbackSubmitted: 'Your sample feedback was added to this preview.',
    feedbackGuest: 'Preview customer',
    recentFeedback: 'Recent reviews',
    markReviewed: 'Mark as reviewed',
    markUnreviewed: 'Mark as new',
    feedbackStatusNew: 'New',
    feedbackStatusReviewed: 'Reviewed',
    noFeedback: 'There is no feedback yet.',
    intro: 'Clear, easy-to-use building blocks for customer and shop experiences.',
    previewNotice:
      'Preview only: products, customers, orders, stock, prices, and feedback are sample data. Actions stay in this preview and do not reach a real store.',
    sectionTokens: 'Visual tokens',
    sectionButtons: 'Buttons and icon labels',
    sectionInputs: 'Inputs and quantity',
    sectionProductStatus: 'Product and order status',
    sectionPickup: 'Pickup window',
    sectionStates: 'Loading, empty, and error states',
    tokenPrimary: 'Primary green',
    tokenAccent: 'Warm yellow',
    tokenSurface: 'White surface',
    tokenBackground: 'Off-white background',
    tokenError: 'Important error',
    tokenBodyHelp: 'Text is designed to stay clear and readable.',
    primaryButtonNotice: 'Primary button preview selected.',
    secondaryButtonNotice: 'Details button preview selected.',
    removeSample: 'Remove sample',
    unavailableHelp: 'This sample button is unavailable.',
    ready: 'Ready for pickup',
    attention: 'Needs attention',
    productPlaceholder: 'Type a preview name',
    sampleProductName: 'Sample puffed rice product',
    sampleProductDescription: 'Preview content only. This is not a live shop listing.',
    priceExample: 'Price display example',
    photoPlaceholder: 'Product photo unavailable',
    photoPlaceholderAlt: 'Product photo unavailable.',
    sampleQuantity: 'Sample quantity',
    packUnit: 'pack',
    previewAvailability: 'Preview availability',
    pendingStatus: 'Waiting for confirmation',
    failedStatus: 'Could not complete',
    unknownStatus: 'Status not set',
    loadingLabel: 'Loading preview content',
    emptyTitle: 'Nothing to show yet',
    emptyDescription: 'When information is available, it will appear here.',
    emptyAction: 'See what is available',
    errorTitle: 'Could not load',
    errorMessage: 'The preview could not load. Please try again.',
    retryNotice: 'Retry preview selected.',
    emptyActionNotice: 'Availability preview selected.',
    dialogTitle: 'Remove this preview?',
    dialogDescription: 'This closes the sample dialog only. No shop data will change.',
    dialogConfirm: 'Confirm preview',
    dialogNotice: 'Preview confirmation completed.',
  },
};

const hi: LocaleDictionary = {
  app: {
    customerOrdering: 'ग्राहक ऑर्डर',
    welcome: 'श्री लक्ष्मी मुड़ी मिल में आपका स्वागत है',
    storefrontHeadline: 'ताज़ा मुरमुरा, आसानी से',
    storefrontDescription: 'उत्पाद देखें, मात्रा चुनें और पिकअप का अनुरोध करें।',
    imageUseNote: 'केवल परोसने का सुझाव — तस्वीरों में दुकान की पैकेजिंग नहीं दिखाई गई है।',
  },
  navigation: {
    home: 'होम',
    settings: 'सेटिंग्स',
    designSystem: 'डिज़ाइन पूर्वावलोकन',
  },
  language: {
    choose: 'अपनी भाषा चुनें',
    label: 'भाषा',
    help: 'अपनी पसंद की भाषा चुनें।',
    savedOnDevice: 'आपकी भाषा इस डिवाइस पर सेव है।',
    profileNotConnected: 'आपकी पसंद इस डिवाइस पर सेव है। प्रोफ़ाइल सिंक अभी उपलब्ध नहीं है।',
    profileConnected: 'आपकी भाषा आपकी प्रोफ़ाइल में भी सेव है।',
    profileSyncFailed: 'भाषा आपकी प्रोफ़ाइल में सेव नहीं हो सकी। फिर कोशिश करें।',
    saveFailed: 'भाषा सेव नहीं हो सकी। फिर कोशिश करें।',
    selected: 'चुनी गई',
  },
  actions: {
    continue: 'जारी रखें',
    viewDetails: 'विवरण देखें',
    backToStart: 'शुरुआत पर जाएँ',
    viewDesignSystem: 'डिज़ाइन पूर्वावलोकन देखें',
    save: 'सेव करें',
    retry: 'फिर कोशिश करें',
    confirm: 'पुष्टि करें',
    cancel: 'रद्द करें',
    unavailable: 'उपलब्ध नहीं',
  },
  fields: {
    productName: 'वस्तु का नाम',
    phoneNumber: 'फ़ोन नंबर',
    quantity: 'मात्रा',
    pickupWindow: 'ले जाने का समय',
    pickupDate: 'ले जाने की तारीख',
    pickupStartTime: 'शुरू होने का समय',
    pickupEndTime: 'समाप्ति का समय',
  },
  validation: {
    required: 'यह जानकारी भरें।',
    phoneNumber: 'सही फ़ोन नंबर दर्ज करें।',
    generic: 'कृपया फिर कोशिश करें।',
  },
  help: {
    productName: 'जिस वस्तु की ज़रूरत है उसका नाम लिखें।',
    phoneNumber: 'देश का कोड चुनें और अपना फ़ोन नंबर दर्ज करें।',
    pickupWindow: 'ले जाने की तारीख और समय चुनें।',
    language: 'इसे बाद में सेटिंग्स में बदल सकते हैं।',
  },
  orderStatus: {
    requested: 'अनुरोध किया गया',
    accepted: 'स्वीकार किया गया',
    preparing: 'तैयार किया जा रहा है',
    ready: 'ले जाने के लिए तैयार',
    collected: 'ले लिया गया',
    rejected: 'अस्वीकार किया गया',
    cancelled: 'रद्द किया गया',
  },
  accessibility: {
    languageSelector: 'भाषा चुनने की सूची',
    countryCodeSelector: 'देश का कॉलिंग कोड',
    themeSelector: 'थीम चुनें',
    increaseQuantity: 'मात्रा बढ़ाएँ',
    decreaseQuantity: 'मात्रा घटाएँ',
    retry: 'फिर कोशिश करें',
    navigation: 'मुख्य नेविगेशन',
  },
  audio: {
    readAloud: 'ज़ोर से पढ़ें',
    stopReading: 'पढ़ना रोकें',
    unavailable: 'पढ़कर सुनाने की सुविधा बाद में उपलब्ध होगी।',
  },
  settings: {
    title: 'सेटिंग्स',
    description: 'ऐप की भाषा, रंग थीम और आवाज़ मार्गदर्शन चुनें।',
    theme: 'रंग थीम',
    lightTheme: 'लाइट मोड',
    spiceTheme: 'मसाला बाज़ार',
    darkTheme: 'डार्क मोड',
    themeSaveFailed: 'इस डिवाइस पर थीम सेव नहीं हो सकी।',
    voiceGuidance: 'आवाज़ मार्गदर्शन',
    voiceGuidanceEnabled: 'आवाज़ मार्गदर्शन चालू है',
    voiceGuidanceDisabled: 'आवाज़ मार्गदर्शन बंद है',
  },
  auth: {
    title: 'साइन इन करें',
    customerSignIn: 'ग्राहक',
    staffSignIn: 'कर्मचारी या मालिक',
    phoneOtp: 'फ़ोन से साइन इन',
    emailPassword: 'ईमेल से साइन इन',
    sendCode: 'सत्यापन कोड भेजें',
    verifyCode: 'कोड सत्यापित करें',
    verificationCode: 'सत्यापन कोड',
    codeSent: 'आपके फ़ोन पर कोड भेजा गया है।',
    email: 'ईमेल',
    password: 'पासवर्ड',
    showPassword: 'पासवर्ड दिखाएँ',
    hidePassword: 'पासवर्ड छिपाएँ',
    signIn: 'साइन इन',
    createAccount: 'खाता बनाएँ',
    dontHaveAccount: 'खाता नहीं है?',
    alreadyHaveAccount: 'पहले से खाता है?',
    or: 'या',
    socialSignInOrSignUp: 'सोशल अकाउंट से साइन अप या साइन इन करें',
    continueWithProvider: '{{provider}} से जारी रखें',
    signupAccessNote:
      'खाता बनाने से डैशबोर्ड का उपयोग नहीं मिलता। कर्मचारी के लिए दुकान-मालिक का आमंत्रण और मालिक के लिए व्यवस्थापक की अनुमति आवश्यक है।',
    phoneVerificationRequired: 'प्रोफ़ाइल सेव करने से पहले अपना फ़ोन नंबर सत्यापित करें।',
    phoneVerified: 'फ़ोन नंबर सत्यापित हो गया है।',
    confirmPassword: 'पासवर्ड की पुष्टि करें',
    accountCreated:
      'यदि खाता बनाया जा सकता है, तो पुष्टि लिंक के लिए अपना इनबॉक्स देखें। कर्मचारी के लिए मालिक का आमंत्रण और मालिक के लिए व्यवस्थापक की अनुमति आवश्यक है।',
    passwordMismatch: 'पासवर्ड मेल नहीं खाते।',
    passwordTooShort: 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
    recoverPassword: 'पासवर्ड वापस पाएँ',
    recoverySent: 'पासवर्ड बदलने का लिंक भेजा गया है।',
    onboardingTitle: 'अपनी जानकारी भरें',
    fullName: 'पूरा नाम',
    addressOptional: 'पता (वैकल्पिक)',
    addressLine1: 'घर का पता',
    addressLine2: 'अतिरिक्त पता',
    locality: 'इलाका',
    city: 'शहर',
    state: 'राज्य',
    postalCode: 'पिन कोड',
    deliveryNotes: 'पते के निर्देश',
    saveProfile: 'प्रोफ़ाइल सेव करें',
    signOut: 'साइन आउट',
    signOutFailed: 'साइन आउट नहीं हो सका।',
    profileSaved: 'आपकी जानकारी सेव हो गई है।',
    inviteOnly: 'दुकान के कर्मचारी खाते केवल आमंत्रण से बनाए जाते हैं।',
    invitePending: 'आपके दुकान खाते का आमंत्रण अभी सक्रिय नहीं है।',
    shopAddressUnavailable: 'पता सेव करने के लिए दुकान का सेटअप ज़रूरी है।',
    customerAccount: 'ग्राहक खाता',
    staffDashboard: 'कर्मचारी डैशबोर्ड',
    ownerDashboard: 'मालिक डैशबोर्ड',
    updatePassword: 'पासवर्ड बदलें',
    loading: 'लोड हो रहा है…',
  },
  tenant: {
    shopLabel: 'दुकान',
    chooseShop: 'दुकान चुनें',
    applyForOwnership: 'अपनी दुकान के पंजीकरण के लिए आवेदन करें',
    storeName: 'दुकान का नाम',
    storeCity: 'शहर',
    supportPhone: 'सहायता फ़ोन',
    submitApplication: 'आवेदन भेजें',
    applicationSubmitted: 'आपका आवेदन भेज दिया गया है।',
    applicationPending: 'आपके आवेदन की समीक्षा हो रही है।',
    applicationApproved: 'आपका आवेदन स्वीकार हो गया है।',
    applicationRejected: 'आपका आवेदन अस्वीकार कर दिया गया है।',
    acceptInvitation: 'कर्मचारी आमंत्रण स्वीकार करें',
    invitationAccepted: 'कर्मचारी आमंत्रण स्वीकार कर लिया गया।',
    pickupEnabled: 'पिकअप ऑर्डर स्वीकार करें',
    openingTime: 'खुलने का समय',
    closingTime: 'बंद होने का समय',
    pickupDays: 'पिकअप के दिन',
    pickupWindowMinutes: 'पिकअप समय अंतराल (मिनट)',
    minimumAdvanceNotice: 'न्यूनतम अग्रिम सूचना (मिनट)',
    timezone: 'समय क्षेत्र',
    shopSettings: 'दुकान की सेटिंग',
  },
  dashboard: {
    title: 'दुकान डैशबोर्ड',
    overviewBannerTitle: 'दुकान की स्थिति एक नज़र में',
    overviewBannerDescription: 'बिक्री, ऑर्डर और स्टॉक देखकर तय करें कि पहले किस पर ध्यान देना है।',
    paidSalesToday: 'आज की प्राप्त बिक्री',
    requestedOrders: 'फ़ैसले की प्रतीक्षा में ऑर्डर',
    activeOrders: 'स्वीकृत/तैयारी में ऑर्डर',
    readyOrders: 'ले जाने के लिए तैयार',
    lowStockProducts: 'कम स्टॉक वाली वस्तुएँ',
    unpaidOrders: 'बकाया/आंशिक भुगतान ऑर्डर',
    recentOrders: 'हाल के ऑर्डर',
    pickupSchedule: 'आज का पिकअप शेड्यूल',
    inventorySummary: 'स्टॉक सारांश',
    quickActions: 'त्वरित कार्रवाई',
    staffAdministration: 'कर्मचारी प्रशासन',
    staffNoPermissions: 'आपके खाते को कर्मचारी अनुमतियाँ नहीं दी गई हैं। दुकान के मालिक से संपर्क करें।',
    staffNoDashboardAccess: 'आपकी दी गई अनुमतियों के साथ डैशबोर्ड आँकड़े उपलब्ध नहीं हैं।',
    noRecentOrders: 'कोई हाल का ऑर्डर नहीं है।',
    noPickupSchedule: 'आज कोई पिकअप शेड्यूल नहीं है।',
    accessDenied: 'इस अनुभाग के लिए आपकी अनुमति नहीं है।',
    notifications: 'सूचनाएँ',
    signInForNotifications: 'सूचनाएँ देखने के लिए साइन इन करें।',
    markAllRead: 'सभी को पढ़ा हुआ चिह्नित करें',
    noNotifications: 'कोई नई सूचना नहीं है।',
    translationUnavailable: 'अनुवाद उपलब्ध नहीं है।',
  },
  catalog: {
    title: 'वस्तुएँ देखें',
    refresh: 'वस्तुएँ फिर से लोड करें',
    search: 'वस्तुएँ खोजें',
    searchHelp: 'नाम से खोजें।',
    allCategories: 'सभी श्रेणियाँ',
    noProducts: 'कोई वस्तु नहीं मिली',
    noProductsHelp: 'दूसरा शब्द लिखें या अलग श्रेणी चुनें।',
    loading: 'वस्तुएँ लोड हो रही हैं…',
    errorTitle: 'वस्तुएँ नहीं लोड हो सकीं',
    retry: 'फिर कोशिश करें',
    previousPage: 'पिछला पृष्ठ',
    nextPage: 'अगला पृष्ठ',
    page: 'पृष्ठ',
    viewProduct: 'वस्तु का विवरण देखें',
    productDetails: 'वस्तु का विवरण',
    chooseUnit: 'पैक या इकाई चुनें',
    quantity: 'कितने चाहिए?',
    estimatedTotal: 'अनुमानित कुल',
    availabilityEstimate:
      'यह हाल के स्टॉक का अनुमान है, आरक्षण नहीं। ऑर्डर की पुष्टि करते समय दुकान उपलब्धता जाँचेगी।',
    imageUnavailable: 'वस्तु की तस्वीर उपलब्ध नहीं',
    minimumOrder: 'न्यूनतम ऑर्डर',
    maximumOrder: 'अधिकतम ऑर्डर',
    notFound: 'यह वस्तु उपलब्ध नहीं है।',
    shopNotConfigured: 'वस्तुएँ दिखाने से पहले दुकान की जानकारी सेट करनी होगी।',
    baseUnit: {
      gram: 'ग्राम',
      piece: 'नग',
    },
    status: {
      available: 'उपलब्ध',
      lowStock: 'कम स्टॉक',
      outOfStock: 'स्टॉक में नहीं',
      untracked: 'स्टॉक दर्ज नहीं होता',
      unknown: 'उपलब्धता की पुष्टि नहीं हुई',
    },
  },
  orderRequest: {
    addToOrder: 'ऑर्डर में जोड़ें',
    adding: 'जोड़ा जा रहा है…',
    title: 'ऑर्डर की जाँच करें',
    loading: 'ऑर्डर की जानकारी लोड हो रही है…',
    empty: 'ऑर्डर में कोई वस्तु नहीं',
    emptyHelp: 'ऑर्डर की जाँच के लिए वस्तुएँ चुनें।',
    browseProducts: 'वस्तुएँ देखें',
    removeItem: 'हटाएँ',
    pickupDate: 'ले जाने की तारीख',
    pickupWindow: 'ले जाने का समय',
    chooseDate: 'तारीख चुनें',
    chooseWindow: 'समय चुनें',
    noWindows: 'इस तारीख को लेने का समय उपलब्ध नहीं है। दूसरी तारीख चुनें।',
    customerNote: 'दुकान के लिए संदेश',
    customerNoteOptional: 'ज़रूरी नहीं।',
    items: 'वस्तुएँ',
    estimatedTotal: 'अनुमानित कुल',
    estimateUnavailable: 'कुल का अनुमान उपलब्ध नहीं है। मात्रा जाँचकर फिर कोशिश करें।',
    confirmedTotal: 'ऑर्डर का कुल',
    submit: 'ऑर्डर का अनुरोध भेजें',
    submitting: 'अनुरोध भेजा जा रहा है…',
    schedulingUnavailable: 'दुकान ने लेने का समय अभी सेट नहीं किया है।',
    unavailableProduct: 'यह वस्तु या पैक अब उपलब्ध नहीं है।',
    invalidQuantity: 'वस्तु की मात्रा ऑर्डर की सीमा में नहीं है।',
    submissionError: 'ऑर्डर का अनुरोध नहीं भेजा जा सका। जानकारी जाँचकर फिर कोशिश करें।',
    confirmationTitle: 'ऑर्डर का अनुरोध भेज दिया गया',
    orderReference: 'ऑर्डर नंबर',
    tracking: 'ऑर्डर की स्थिति',
    trackOrder: 'ऑर्डर की स्थिति देखें',
    notFound: 'यह ऑर्डर नहीं मिला।',
    pickupDetails: 'ले जाने की जानकारी',
  },
  customerProfile: {
    title: 'मेरा खाता',
    profile: 'मेरी जानकारी',
    saveProfile: 'जानकारी सहेजें',
    saving: 'सहेजा जा रहा है…',
    profileSaved: 'आपकी जानकारी सहेज दी गई।',
    profileFailed: 'आपकी जानकारी सहेजी नहीं जा सकी।',
    phoneVerified: 'फोन नंबर सत्यापित है',
    phoneUnverified: 'फोन नंबर अभी सत्यापित नहीं है',
    addresses: 'पते',
    addAddress: 'पता जोड़ें',
    editAddress: 'पता बदलें',
    addressLabel: 'पते का नाम',
    addressLine1: 'मकान नंबर और सड़क',
    addressLine2: 'अतिरिक्त पता',
    locality: 'इलाका',
    city: 'शहर',
    state: 'राज्य',
    postalCode: 'पिन कोड',
    deliveryNotes: 'आप तक पहुँचने की जानकारी',
    defaultAddress: 'मुख्य पता',
    makeDefault: 'मुख्य पता बनाएँ',
    saveAddress: 'पता सहेजें',
    deleteAddress: 'पता हटाएँ',
    noAddresses: 'अभी कोई पता नहीं जोड़ा गया।',
    addressSaved: 'पता सहेज दिया गया।',
    addressDeleted: 'पता हटा दिया गया।',
    orderHistory: 'मेरे ऑर्डर',
    noOrders: 'आपके ऑर्डर यहाँ दिखाई देंगे।',
    reorder: 'फिर से ऑर्डर करें',
    reorderConfirm: 'क्या मौजूदा ऑर्डर सूची को इन वस्तुओं से बदलें?',
    support: 'दुकान से संपर्क करें',
    contactShop: 'दुकान को फोन करें',
    supportUnavailable: 'दुकान का संपर्क नंबर अभी उपलब्ध नहीं है।',
    customerSearch: 'नाम या सत्यापित फोन से ग्राहक खोजें',
    customerSearchHelp: 'नाम या सत्यापित फोन नंबर का कुछ हिस्सा लिखें।',
    searchCustomers: 'ग्राहक खोजें',
    noCustomers: 'कोई ग्राहक नहीं मिला।',
    verifiedPhone: 'सत्यापित फोन',
    unverifiedPhone: 'असत्यापित फोन',
    internalNotes: 'दुकान की आंतरिक टिप्पणियाँ',
    addNote: 'टिप्पणी सहेजें',
    notePlaceholder: 'इस ग्राहक के बारे में आंतरिक टिप्पणी',
    noteSaved: 'टिप्पणी सहेज दी गई।',
    noNotes: 'कोई आंतरिक टिप्पणी नहीं है।',
    ordersUnavailable: 'आपको ऑर्डर इतिहास देखने की अनुमति नहीं है।',
    paymentsUnavailable: 'आपको भुगतान विवरण देखने की अनुमति नहीं है।',
    paymentSummary: 'भुगतान विवरण',
    paid: 'भुगतान हुआ',
    due: 'बाकी',
    customerNotFound: 'ग्राहक नहीं मिला।',
    loading: 'खाते की जानकारी लोड हो रही है…',
    loadError: 'खाते की जानकारी लोड नहीं हो सकी।',
    retry: 'फिर कोशिश करें',
  },
  orderManagement: {
    title: 'ऑर्डर प्रबंधन',
    description: 'अनुरोध देखें, स्टॉक आरक्षित करें और ऑर्डर की स्थिति बदलें।',
    loading: 'ऑर्डर लोड हो रहे हैं…',
    loadError: 'ऑर्डर नहीं दिखाए जा सके।',
    retry: 'फिर कोशिश करें',
    shopNotConfigured: 'दुकान सेट नहीं है। फिर कोशिश करें।',
    refresh: 'ऑर्डर फिर से लोड करें',
    pickupDate: 'ले जाने की तारीख',
    status: 'ऑर्डर की स्थिति',
    allStatuses: 'सभी स्थितियाँ',
    applyFilters: 'फ़िल्टर लागू करें',
    moreActions: 'अन्य कार्रवाइयाँ',
    empty: 'कोई ऑर्डर नहीं मिला',
    emptyDescription: 'चुनी गई तारीख या स्थिति के लिए कोई ऑर्डर नहीं है।',
    orderReference: 'ऑर्डर नंबर',
    customer: 'ग्राहक',
    items: 'वस्तुएँ',
    pickup: 'ले जाने का समय',
    total: 'कुल',
    stockAvailability: 'स्टॉक की उपलब्धता',
    requestedQuantity: 'ज़रूरी मात्रा',
    availableQuantity: 'बेचने के लिए उपलब्ध',
    notTracked: 'इस वस्तु का स्टॉक दर्ज नहीं होता।',
    accept: 'ऑर्डर स्वीकार करें',
    reject: 'ऑर्डर अस्वीकार करें',
    prepare: 'तैयारी शुरू करें',
    markReady: 'ले जाने के लिए तैयार करें',
    collect: 'ले जाया गया चिह्नित करें',
    cancelOrder: 'ऑर्डर रद्द करें',
    reasonForChange: 'कारण (अस्वीकार या रद्द करने के लिए ज़रूरी)',
    reasonRequired: 'आगे बढ़ने के लिए कारण लिखें।',
    confirmTitle: 'क्या ऑर्डर की स्थिति बदलें?',
    confirmDescription: 'इस बदलाव से ऑर्डर की स्थिति और आरक्षित स्टॉक प्रभावित होगा।',
    confirmAction: 'पुष्टि करें',
    dismiss: 'वापस जाएँ',
    transitionFailed: 'ऑर्डर की स्थिति नहीं बदली जा सकी।',
    retryAction: 'फिर कोशिश करें',
    transitionSucceeded: 'ऑर्डर की स्थिति अपडेट हो गई।',
  },
  fulfilment: {
    title: 'पिकअप ऑर्डर',
    description: 'तैयारी, भुगतान दर्ज करना और ऑर्डर सौंपना सँभालें।',
    search: 'ऑर्डर नंबर या फोन से खोजें',
    searchHelp: 'ऑर्डर नंबर या ग्राहक का फोन नंबर लिखें।',
    noPermissionOrders: 'आपको इस दुकान के ऑर्डर देखने की अनुमति नहीं है।',
    noPermissionCustomers: 'ऑर्डर संभालने के लिए ग्राहक विवरण देखने की अनुमति चाहिए।',
    noManageOrders: 'आपको ऑर्डर की स्थिति बदलने की अनुमति नहीं है।',
    noManagePayments: 'आपको भुगतान दर्ज करने की अनुमति नहीं है।',
    verifyItems: 'मैंने सभी वस्तुओं और उनकी मात्रा की जाँच कर ली है।',
    partialCollectionUnsupported: 'आंशिक रूप से ऑर्डर देना उपलब्ध नहीं है। केवल पूरा ऑर्डर दें।',
    collectAll: 'पूरा ऑर्डर सौंपें',
    collectionSucceeded: 'ऑर्डर सौंप दिया गया।',
    timeline: 'स्थिति का इतिहास',
    readyAt: 'तैयार होने का समय',
    receipt: 'रसीद',
    printReceipt: 'रसीद प्रिंट करें',
    shareReceipt: 'रसीद साझा करें',
    receiptTitle: 'ऑर्डर रसीद',
    paymentSummary: 'भुगतान का सारांश',
    paidSoFar: 'अब तक चुकाया',
    balanceDue: 'बाकी राशि',
    noPayments: 'कोई भुगतान दर्ज नहीं है।',
    paymentAccessUnavailable: 'आपको भुगतान विवरण देखने की अनुमति नहीं है।',
    recordPayment: 'भुगतान दर्ज करें',
    amount: 'राशि (रु.)',
    method: 'भुगतान का तरीका',
    status: 'भुगतान की स्थिति',
    reference: 'भुगतान संदर्भ',
    referenceOptional: 'वैकल्पिक',
    savePayment: 'भुगतान सहेजें',
    savingPayment: 'सहेजा जा रहा है…',
    paymentSaved: 'भुगतान दर्ज हो गया।',
    paymentFailed: 'भुगतान दर्ज नहीं हो सका।',
    cash: 'नकद',
    upi: 'यूपीआई',
    other: 'अन्य',
    pending: 'लंबित',
    completed: 'पूरा',
    failed: 'विफल',
    refunded: 'रिफंड किया गया',
    partially_refunded: 'कुछ राशि रिफंड हुई',
  },
  payments: {
    title: 'भुगतान मिलान',
    description: 'दर्ज भुगतानों, रिफंड और सुधारों की समीक्षा करें।',
    loading: 'भुगतान इतिहास लोड हो रहा है…',
    errorTitle: 'भुगतान इतिहास लोड नहीं हो सका',
    retry: 'फिर कोशिश करें',
    refresh: 'भुगतान रीफ़्रेश करें',
    live: 'लाइव',
    reconnecting: 'फिर से कनेक्ट हो रहा है',
    lastUpdated: 'अंतिम अपडेट',
    searchActivity: 'भुगतान गतिविधि खोजें',
    searchActivityPlaceholder: 'ऑर्डर, ग्राहक या संदर्भ से खोजें',
    filterActivity: 'गतिविधि का प्रकार',
    allActivity: 'सभी गतिविधियाँ',
    paymentsOnly: 'भुगतान',
    adjustmentsOnly: 'रिफंड और सुधार',
    noMatchingEntries: 'इन फ़िल्टर से मेल खाती कोई गतिविधि नहीं है।',
    noMatchingEntriesDescription: 'कोई दूसरा खोज शब्द या गतिविधि का प्रकार चुनकर देखें।',
    empty: 'अभी कोई भुगतान गतिविधि नहीं है।',
    activity: 'हाल की गतिविधि',
    activityLimit: 'हाल की 100 प्रविष्टियाँ दिखाई गई हैं; ऊपर के कुल में पूरा इतिहास शामिल है।',
    collectedPaise: 'कुल प्राप्त राशि',
    cashCollectedPaise: 'नकद से प्राप्त',
    upiCollectedPaise: 'UPI से प्राप्त',
    otherCollectedPaise: 'अन्य तरीकों से',
    refundedPaise: 'रिफंड',
    correctionCreditsPaise: 'सुधार जमा',
    correctionDebitsPaise: 'सुधार कटौती',
    netCollectedPaise: 'शुद्ध प्राप्त राशि',
    completedPaymentCount: 'पूरे हुए भुगतान',
    customer: 'ग्राहक',
    order: 'ऑर्डर',
    paidAt: 'भुगतान का समय',
    recordedAt: 'दर्ज करने का समय',
    recordedBy: 'दर्ज करने वाले',
    reference: 'संदर्भ',
    note: 'टिप्पणी',
    adjustmentNote: 'रिफंड या सुधार का कारण',
    addAdjustment: 'रिफंड / सुधार दर्ज करें',
    saveAdjustment: 'दर्ज करें',
    savingAdjustment: 'दर्ज हो रहा है…',
    adjustmentSaved: 'रिफंड या सुधार दर्ज हो गया।',
    adjustmentFailed: 'रिफंड या सुधार दर्ज नहीं हो सका।',
    adjustmentType: 'कार्रवाई',
    direction: 'राशि का प्रभाव',
    amount: 'राशि (रु.)',
    method: 'तरीका',
    refund: 'रिफंड',
    correction: 'सुधार',
    debit: 'घटाएँ',
    credit: 'बढ़ाएँ',
    reason: 'कारण',
    noEntries: 'इस भुगतान के लिए कोई सुधार दर्ज नहीं है।',
    revenueTiming: 'कुल प्राप्त राशि पूरे हुए भुगतानों के समय से गिनी जाती है। ऑर्डर स्वीकार करना आय नहीं है।',
    state: {
      unpaid: 'भुगतान नहीं हुआ',
      partially_paid: 'कुछ भुगतान हुआ',
      paid: 'पूरा भुगतान हुआ',
      partially_refunded: 'कुछ राशि वापस हुई',
      refunded: 'पूरी राशि वापस हुई',
    },
  },
  finances: {
    title: 'खरीद, खर्च और रिपोर्ट',
    description: 'खरीद दर्ज करें, स्टॉक प्राप्त करें, खर्च जोड़ें और कारोबार की रिपोर्ट देखें।',
    loading: 'वित्तीय जानकारी लोड हो रही है…',
    errorTitle: 'वित्तीय जानकारी लोड नहीं हो सकी',
    retry: 'फिर कोशिश करें',
    refresh: 'वित्तीय जानकारी फिर से लोड करें',
    accessDenied: 'आपको वित्तीय या स्टॉक जानकारी देखने की अनुमति नहीं है।',
    purchaseTitle: 'स्टॉक खरीद दर्ज करें',
    purchaseDescription: 'पहले खरीद को ड्राफ़्ट के रूप में सेव करें। स्टॉक बढ़ाने के लिए “स्टॉक प्राप्त करें” चुनें।',
    supplier: 'आपूर्तिकर्ता',
    purchaseDate: 'खरीद की तारीख',
    invoiceReference: 'बिल / संदर्भ नंबर',
    note: 'टिप्पणी',
    product: 'वस्तु',
    unit: 'इकाई',
    quantity: 'मात्रा',
    unitCost: 'मुख्य इकाई की लागत (रु.)',
    unitCostHelp: 'उदाहरण: ₹60 प्रति किलोग्राम का अर्थ ₹0.06 प्रति ग्राम है।',
    addItem: 'एक और वस्तु जोड़ें',
    removeItem: 'वस्तु हटाएँ',
    saveDraft: 'खरीद ड्राफ़्ट सेव करें',
    savingDraft: 'ड्राफ़्ट सेव हो रहा है…',
    draftSaved: 'खरीद ड्राफ़्ट सेव हो गया।',
    receiveStock: 'स्टॉक प्राप्त करें',
    receivingStock: 'स्टॉक जोड़ा जा रहा है…',
    purchaseReceived: 'स्टॉक इन्वेंटरी में प्राप्त हो गया।',
    cancelDraft: 'ड्राफ़्ट रद्द करें',
    purchaseCancelled: 'खरीद ड्राफ़्ट रद्द हो गया।',
    purchaseList: 'हाल की खरीद',
    noPurchases: 'अभी कोई खरीद दर्ज नहीं है।',
    draft: 'ड्राफ़्ट',
    received: 'प्राप्त',
    cancelled: 'रद्द',
    expensesTitle: 'खर्च दर्ज करें',
    expenseTitle: 'खर्च का विवरण',
    category: 'खर्च की श्रेणी',
    rent: 'किराया',
    utilities: 'बिजली / पानी',
    transport: 'परिवहन',
    supplies: 'सामान',
    wages: 'मज़दूरी',
    otherCategory: 'अन्य खर्च',
    amount: 'राशि (रु.)',
    expenseDate: 'खर्च की तारीख',
    method: 'भुगतान का तरीका',
    cash: 'नकद',
    upi: 'UPI',
    other: 'अन्य',
    receipt: 'रसीद फ़ाइल',
    receiptOptional: 'रसीद देना वैकल्पिक है',
    receiptHelp: 'JPG, PNG या PDF; अधिकतम 5 MB।',
    saveExpense: 'खर्च दर्ज करें',
    savingExpense: 'खर्च दर्ज हो रहा है…',
    expenseSaved: 'खर्च दर्ज हो गया।',
    receiptUploadFailed: 'खर्च सेव हो गया, लेकिन रसीद नहीं जुड़ी। फिर कोशिश करें।',
    retryReceipt: 'रसीद फिर से अपलोड करें',
    viewReceipt: 'रसीद देखें',
    noExpenses: 'अभी कोई खर्च दर्ज नहीं है।',
    recordedBy: 'दर्ज करने वाला खाता',
    reportsTitle: 'कारोबार की रिपोर्ट',
    today: 'आज',
    week: 'इस सप्ताह',
    month: 'इस महीने',
    year: 'इस साल',
    custom: 'तारीखें चुनें',
    startDate: 'शुरुआत की तारीख',
    lastIncludedDate: 'आखिरी शामिल तारीख',
    exclusiveEndHelp:
      'चुनी हुई आखिरी तारीख रिपोर्ट में शामिल होगी; डेटाबेस अगली तारीख की शुरुआत को सीमा मानेगा।',
    runReport: 'रिपोर्ट बनाएँ',
    runningReport: 'रिपोर्ट बन रही है…',
    exportCsv: 'CSV डाउनलोड करें',
    generatedAt: 'रिपोर्ट बनाई गई',
    orderCount: 'ऑर्डर की संख्या',
    salesRevenue: 'पूरे हुए ऑर्डर की बिक्री',
    collected: 'पूरे हुए भुगतान',
    cashCollected: 'नकद वसूली',
    upiCollected: 'UPI वसूली',
    otherCollected: 'अन्य भुगतान',
    refunds: 'रिफंड',
    netSales: 'रिफंड के बाद बिक्री',
    outstanding: 'बाकी राशि',
    stockPurchases: 'प्राप्त स्टॉक की खरीद',
    operatingExpenses: 'परिचालन खर्च',
    estimatedCogs: 'बेचे गए स्टॉक की अनुमानित लागत',
    estimatedGrossProfit: 'अनुमानित सकल लाभ',
    estimatedNetProfit: 'अनुमानित शुद्ध लाभ',
    profitUnavailable: 'कुछ बेची गई वस्तुओं की खरीद लागत दर्ज नहीं है। लाभ की गणना नहीं हो सकती।',
    profitEstimateNote:
      'लाभ एक अनुमान है: प्राप्त खरीद के दर्ज खर्च का भारित औसत इस्तेमाल होता है। शुरुआती स्टॉक की लागत दर्ज न होने पर शामिल नहीं होगी।',
    costCoverageRecorded: 'सभी बेची गई वस्तुओं की दर्ज खरीद लागत उपलब्ध है; लाभ फिर भी अनुमान है।',
    costCoverageIncomplete: 'कुछ बेची गई वस्तुओं की खरीद लागत दर्ज नहीं है; लाभ उपलब्ध नहीं है।',
    productSales: 'वस्तु के अनुसार बिक्री',
    productName: 'वस्तु',
    quantitySold: 'बेची गई मात्रा',
    salesAmount: 'बिक्री राशि',
    emptyReport: 'इन तारीखों में कोई बिक्री या ऑर्डर नहीं है।',
  },
  inventory: {
    title: 'स्टॉक प्रबंधन',
    description: 'वस्तुएँ, मौजूदा स्टॉक और स्टॉक में बदलाव सँभालें।',
    loading: 'स्टॉक जानकारी लोड हो रही है…',
    errorTitle: 'स्टॉक जानकारी लोड नहीं हो सकी',
    retry: 'फिर कोशिश करें',
    shopNotConfigured: 'दुकान सेट नहीं है। फिर कोशिश करें।',
    accessDenied: 'आपके खाते को स्टॉक देखने की अनुमति नहीं है।',
    refresh: 'स्टॉक फिर से लोड करें',
    search: 'वस्तुएँ खोजें',
    searchHelp: 'नाम से खोजें।',
    allCategories: 'सभी श्रेणियाँ',
    lowStockOnly: 'सिर्फ़ कम स्टॉक वाली वस्तुएँ',
    lowStockAlerts: 'कम स्टॉक की चेतावनी',
    noProducts: 'कोई वस्तु नहीं मिली',
    notRecorded: 'स्टॉक दर्ज नहीं है',
    notTracked: 'स्टॉक की गिनती नहीं होती',
    onHand: 'दुकान में मौजूद',
    reserved: 'ऑर्डर के लिए रखा गया',
    available: 'बेचने के लिए उपलब्ध',
    lowStockThreshold: 'कम स्टॉक की सीमा',
    lowStock: 'कम स्टॉक',
    archived: 'संग्रहित',
    editProduct: 'वस्तु बदलें',
    newProduct: 'नई वस्तु',
    archiveProduct: 'वस्तु संग्रहित करें',
    archiveConfirmation: 'यह वस्तु ग्राहकों को नहीं दिखेगी। इसका स्टॉक इतिहास बना रहेगा।',
    archiveConfirmed: 'वस्तु संग्रहित हो गई।',
    productName: 'वस्तु का नाम',
    descriptionField: 'विवरण',
    category: 'श्रेणी',
    baseUnit: 'मुख्य इकाई',
    minimumOrder: 'न्यूनतम ऑर्डर मात्रा',
    maximumOrder: 'अधिकतम ऑर्डर मात्रा',
    stockTracked: 'स्टॉक गिनें',
    sellingUnits: 'बेचने की इकाइयाँ',
    unitCode: 'इकाई कोड',
    unitName: 'इकाई का नाम',
    baseQuantityPerUnit: 'एक इकाई की मुख्य मात्रा',
    priceRupees: 'कीमत (₹)',
    active: 'बिक्री के लिए उपलब्ध',
    addUnit: 'एक और इकाई जोड़ें',
    saveProduct: 'वस्तु सेव करें',
    savingProduct: 'सेव हो रहा है…',
    productSaved: 'वस्तु सेव हो गई।',
    productSaveError: 'वस्तु सेव नहीं हो सकी।',
    stockMovement: 'स्टॉक में बदलाव दर्ज करें',
    chooseProduct: 'वस्तु चुनें',
    chooseUnit: 'इकाई चुनें',
    quantity: 'मात्रा',
    direction: 'बदलाव',
    stockIn: 'स्टॉक जोड़ें',
    stockOut: 'स्टॉक घटाएँ',
    reason: 'कारण',
    adjustment: 'समायोजन',
    waste: 'बर्बादी',
    damage: 'नुकसान',
    correction: 'गिनती सुधारें',
    purchase: 'खरीद',
    sale: 'बिक्री',
    return: 'वापसी',
    orderReservation: 'ऑर्डर के लिए आरक्षित',
    orderRelease: 'ऑर्डर आरक्षण हटाया',
    supplier: 'आपूर्तिकर्ता',
    unitCostRupeesPerBase: 'मुख्य इकाई की लागत (₹)',
    unitCostHelp: 'उदाहरण: ₹60 प्रति किलो का अर्थ है ₹0.06 प्रति ग्राम।',
    note: 'टिप्पणी',
    recordMovement: 'बदलाव दर्ज करें',
    receivePurchase: 'खरीद का स्टॉक लें',
    savingMovement: 'दर्ज हो रहा है…',
    movementSaved: 'स्टॉक में बदलाव दर्ज हो गया।',
    purchaseReceived: 'खरीद स्टॉक में जोड़ दी गई।',
    movementFailed: 'स्टॉक में बदलाव दर्ज नहीं हो सका।',
    purchaseFailed: 'खरीद दर्ज नहीं हो सकी।',
    history: 'हाल के स्टॉक बदलाव',
    emptyHistory: 'अभी तक कोई स्टॉक बदलाव दर्ज नहीं है।',
    actorUnknown: 'नाम उपलब्ध नहीं',
  },
  demo: {
    title: 'डिज़ाइन पूर्वावलोकन',
    workspaceTitle: 'ऐप का इंटरैक्टिव पूर्वावलोकन',
    customerArea: 'ग्राहकों के लिए',
    storeArea: 'दुकान प्रबंधन',
    whatsappContact: 'WhatsApp पर संपर्क करें',
    whatsappNotConfigured: 'इस पूर्वावलोकन में WhatsApp संपर्क अभी सेट नहीं है।',
    pages: {
      storefront: {
        title: 'उत्पाद देखें',
        description: 'उपलब्ध मुरमुरा और नाश्ते देखें, फिर अपनी पसंद की चीज़ें कार्ट में जोड़ें।',
      },
      cart: {
        title: 'मेरा कार्ट',
        description: 'पिकअप का अनुरोध भेजने से पहले मात्रा और अनुमानित कुल राशि जाँचें।',
      },
      myOrders: {
        title: 'मेरे ऑर्डर',
        description: 'ऑर्डर की स्थिति, पिकअप की तारीख और भुगतान की जानकारी देखें।',
      },
      overview: {
        title: 'दुकान की स्थिति',
        description: 'चुनी हुई अवधि की बिक्री, ऑर्डर और कम स्टॉक वाली चीज़ें एक जगह देखें।',
      },
      orders: {
        title: 'ऑर्डर',
        description: 'नए अनुरोध देखें और पिकअप तक हर ऑर्डर की स्थिति अपडेट करें।',
      },
      inventory: {
        title: 'उत्पाद और स्टॉक',
        description: 'उत्पादों की कीमत और उपलब्ध स्टॉक एक नज़र में जाँचें।',
      },
      customers: {
        title: 'ग्राहक',
        description: 'ग्राहकों को खोजें और उनके ऑर्डर का इतिहास व कुल राशि देखें।',
      },
      feedback: {
        title: 'ग्राहक समीक्षाएँ',
        description: 'ग्राहकों की रेटिंग और टिप्पणियाँ एक जगह पढ़ें।',
      },
      payments: {
        title: 'भुगतान',
        description: 'देखें कि किन ऑर्डर का भुगतान हो चुका है और किनका बाकी है।',
      },
      reports: {
        title: 'बिक्री और खर्च',
        description: 'चुनी हुई तारीखों में बिक्री और दर्ज खर्चों की तुलना करें।',
      },
      staff: {
        title: 'टीम',
        description: 'टीम के सदस्यों की जानकारी और सक्रिय स्थिति सँभालें।',
      },
      settings: {
        title: 'सेटिंग्स',
        description: 'भाषा और रंग थीम चुनें, और पूर्वावलोकन में दुकान का नाम बदलें।',
      },
    },
    openWorkspace: 'पूरा ऐप पूर्वावलोकन देखें',
    previewLabel: 'नमूना पूर्वावलोकन',
    paymentMethods: 'भुगतान के तरीके',
    paymentMethodHint:
      'ग्राहक ने जिस तरीके से भुगतान किया, उसे चुनें। भुगतान दर्ज करने पर यह तरीका ऑर्डर के साथ सहेजा जाएगा।',
    paymentSnapshot: 'भुगतान की स्थिति',
    paymentSnapshotHint: 'इस तारीख सीमा में ऑर्डर या भुगतान रिकॉर्ड बदलने पर ये नमूना आँकड़े तुरंत अपडेट होते हैं।',
    paidOrderCount: 'पूरी तरह भुगतान किए ऑर्डर',
    openPaymentCount: 'जिन ऑर्डर का भुगतान बाकी है',
    metricsSummary: 'सारांश आँकड़े',
    businessTimeZone: 'समय क्षेत्र',
    statsRange: 'आँकड़ों की अवधि',
    rangeToday: 'आज',
    rangeYesterday: 'कल',
    range3Days: 'पिछले 3 दिन',
    range7Days: 'पिछले 7 दिन',
    range14Days: 'पिछले 14 दिन',
    range30Days: 'पिछले 30 दिन',
    range90Days: 'पिछले 90 दिन',
    range1Year: 'पिछला 1 साल',
    range2Years: 'पिछले 2 साल',
    rangeCustom: 'तारीखें चुनें',
    orderCalendar: 'ऑर्डर कैलेंडर',
    previousMonth: 'पिछला महीना',
    nextMonth: 'अगला महीना',
    noOrdersOnDate: 'इस तारीख पर कोई ऑर्डर नहीं है।',
    footerShop: 'दुकान',
    footerManage: 'प्रबंधन',
    footerFollowUs: 'हमसे जुड़ें',
    dateFrom: 'शुरुआत की तारीख',
    dateTo: 'अंतिम तारीख',
    paidSales: 'प्राप्त बिक्री',
    totalSales: 'कुल बिक्री',
    totalOrders: 'ऑर्डर',
    totalSpent: 'कुल खर्च',
    rangeError: 'मान्य तारीख सीमा चुनें।',
    noSalesInRange: 'इस तारीख सीमा में कोई प्राप्त बिक्री नहीं है।',
    noOrdersInRange: 'इस तारीख सीमा में कोई ऑर्डर नहीं है।',
    preferenceSaveFailed: 'यह चयन इस डिवाइस पर सेव नहीं हो सका।',
    storeName: 'दुकान का नाम',
    settingsIntro: 'दुकान की प्रोफ़ाइल और ऐप की पसंद एक ही जगह पर सँभालें।',
    settingsPreferences: 'अपना अनुभव चुनें',
    storeProfile: 'दुकान की प्रोफ़ाइल',
    storeProfileDescription: 'इस पूर्वावलोकन में दिखने वाला नाम बदलें।',
    previewWorkspace: 'पूर्वावलोकन कार्यक्षेत्र',
    sampleOrders: 'नमूना ऑर्डर',
    storeNameSaved: 'दुकान का नाम इस पूर्वावलोकन में सेव हो गया।',
    ordersCount: '{{count}} ऑर्डर',
    staffActive: 'सक्रिय',
    staffInactive: 'निष्क्रिय',
    activateStaff: 'सक्रिय करें',
    deactivateStaff: 'निष्क्रिय करें',
    feedback: 'रेटिंग और राय',
    customerFeedback: 'ग्राहकों की राय',
    downloadApp: 'मोबाइल ऐप पाएँ',
    downloadOn: 'डाउनलोड करें',
    getItOn: 'यहाँ पाएँ',
    mobileAppComingSoon: 'ऐप स्टोर पर जल्द उपलब्ध होगा।',
    mobileAppUnavailable: 'मोबाइल ऐप अभी प्रकाशित नहीं है। लॉन्च के बाद डाउनलोड लिंक यहाँ दिखेंगे।',
    averageRating: 'औसत रेटिंग',
    reviewCount: '{{count}} समीक्षाएँ',
    ratingBreakdown: 'रेटिंग का विवरण',
    ratingPrompt: 'अपनी रेटिंग चुनें',
    ratingChoice: '{{rating}} स्टार रेटिंग',
    writeFeedback: 'अपना अनुभव साझा करें',
    feedbackAbout: 'यह राय किस बारे में है?',
    storeFeedback: 'दुकान का अनुभव',
    feedbackName: 'नाम (वैकल्पिक)',
    feedbackComment: 'आपकी राय',
    feedbackCommentPlaceholder: 'आपको क्या पसंद आया?',
    submitFeedback: 'राय भेजें',
    feedbackSubmitted: 'आपकी नमूना राय इस पूर्वावलोकन में जोड़ दी गई।',
    feedbackGuest: 'पूर्वावलोकन ग्राहक',
    recentFeedback: 'हाल की समीक्षाएँ',
    markReviewed: 'समीक्षा किया हुआ चिह्नित करें',
    markUnreviewed: 'नया चिह्नित करें',
    feedbackStatusNew: 'नई',
    feedbackStatusReviewed: 'समीक्षा हुई',
    noFeedback: 'अभी कोई राय नहीं है।',
    intro: 'ग्राहकों और दुकान के लिए आसान नमूना सुविधाएँ।',
    previewNotice:
      'केवल पूर्वावलोकन: उत्पाद, ग्राहक, ऑर्डर, स्टॉक, कीमतें और राय नमूना डेटा हैं। कार्रवाइयाँ इसी पूर्वावलोकन में रहती हैं और वास्तविक दुकान तक नहीं पहुँचतीं।',
    sectionTokens: 'रंग और रूप',
    sectionButtons: 'बटन और संकेत',
    sectionInputs: 'जानकारी और मात्रा',
    sectionProductStatus: 'वस्तु और ऑर्डर की स्थिति',
    sectionPickup: 'ले जाने का समय',
    sectionStates: 'लोड, खाली और त्रुटि संदेश',
    tokenPrimary: 'मुख्य हरा रंग',
    tokenAccent: 'पीला रंग',
    tokenSurface: 'सफ़ेद सतह',
    tokenBackground: 'हल्की पृष्ठभूमि',
    tokenError: 'ज़रूरी त्रुटि',
    tokenBodyHelp: 'पाठ साफ़ और पढ़ने में आसान है।',
    primaryButtonNotice: 'मुख्य बटन का नमूना चुना गया।',
    secondaryButtonNotice: 'विवरण बटन का नमूना चुना गया।',
    removeSample: 'नमूना हटाएँ',
    unavailableHelp: 'यह नमूना बटन उपलब्ध नहीं है।',
    ready: 'ले जाने के लिए तैयार',
    attention: 'ध्यान दें',
    productPlaceholder: 'नमूना नाम लिखें',
    sampleProductName: 'मुरमुरे की नमूना वस्तु',
    sampleProductDescription: 'सिर्फ़ नमूना जानकारी। यह दुकान की असली वस्तु नहीं है।',
    priceExample: 'कीमत दिखाने का नमूना',
    photoPlaceholder: 'वस्तु की तस्वीर उपलब्ध नहीं',
    photoPlaceholderAlt: 'वस्तु की तस्वीर उपलब्ध नहीं।',
    sampleQuantity: 'नमूना मात्रा',
    packUnit: 'पैक',
    previewAvailability: 'नमूने की उपलब्धता',
    pendingStatus: 'पुष्टि का इंतज़ार है',
    failedStatus: 'पूरा नहीं हो सका',
    unknownStatus: 'स्थिति उपलब्ध नहीं',
    loadingLabel: 'नमूना जानकारी लोड हो रही है',
    emptyTitle: 'अभी दिखाने के लिए कुछ नहीं',
    emptyDescription: 'जानकारी उपलब्ध होने पर यहाँ दिखाई देगी।',
    emptyAction: 'उपलब्ध वस्तुएँ देखें',
    errorTitle: 'लोड नहीं हो सका',
    errorMessage: 'नमूना लोड नहीं हुआ। फिर कोशिश करें।',
    retryNotice: 'फिर कोशिश का नमूना चुना गया।',
    emptyActionNotice: 'उपलब्धता का नमूना चुना गया।',
    dialogTitle: 'यह नमूना हटाएँ?',
    dialogDescription: 'इससे सिर्फ़ नमूना संदेश बंद होगा। दुकान की जानकारी नहीं बदलेगी।',
    dialogConfirm: 'नमूने की पुष्टि करें',
    dialogNotice: 'नमूने की पुष्टि पूरी हुई।',
  },
};

export const localeDictionaries = {
  te,
  en,
  hi,
  or: odiaLocale,
  bn: bengaliLocale,
} satisfies Record<LocaleCode, PartialLocaleDictionary>;

export const translationResources = {
  te: { translation: te },
  en: { translation: en },
  hi: { translation: hi },
  or: { translation: odiaLocale },
  bn: { translation: bengaliLocale },
} as const;

export const localeReviewStatus = {
  te: 'needs-human-review',
  en: 'draft',
  hi: 'needs-human-review',
  or: 'needs-human-review',
  bn: 'needs-human-review',
} as const satisfies Record<LocaleCode, 'draft' | 'needs-human-review'>;

export function isSupportedLocale(value: unknown): value is LocaleCode {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function getMissingTranslationKeys(locale: LocaleCode): string[] {
  const required = flattenDictionary(localeDictionaries.en);
  const translated = flattenDictionary(localeDictionaries[locale]);
  return Object.keys(required).filter((key) => {
    const value = translated[key];
    return typeof value !== 'string' || value.trim().length === 0;
  });
}

export function createI18nInstance(locale: LocaleCode = DEFAULT_LOCALE) {
  const instance = createInstance();
  void instance.init({
    resources: translationResources,
    lng: locale,
    fallbackLng: {
      or: ['en'],
      bn: ['en'],
      default: [DEFAULT_LOCALE],
    },
    supportedLngs: [...SUPPORTED_LOCALES],
    defaultNS: 'translation',
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}

export function formatLocaleNumber(value: number, locale: LocaleCode): string {
  if (!Number.isFinite(value)) {
    throw new RangeError('Number to format must be finite.');
  }
  return new Intl.NumberFormat(localeMetadata[locale].intlLocale).format(value);
}

export function formatLocaleCurrency(amountPaise: number, locale: LocaleCode): string {
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 0) {
    throw new RangeError('Amount must be a non-negative safe integer in paise.');
  }
  return new Intl.NumberFormat(localeMetadata[locale].intlLocale, {
    style: 'currency',
    currency: 'INR',
  }).format(amountPaise / 100);
}

export function formatLocaleSignedCurrency(amountPaise: number, locale: LocaleCode): string {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new RangeError('Amount must be a safe integer in paise.');
  }
  return amountPaise < 0
    ? `-${formatLocaleCurrency(Math.abs(amountPaise), locale)}`
    : formatLocaleCurrency(amountPaise, locale);
}

export function formatLocaleDateTime(value: Date | string, locale: LocaleCode): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError('Date to format must be a valid instant.');
  }
  return new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

export function formatLocaleDateOnly(value: string, locale: LocaleCode): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new RangeError('Date-only value must be a valid YYYY-MM-DD date.');
  }
  return new Intl.DateTimeFormat(localeMetadata[locale].intlLocale, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(date);
}

export interface LocalePreferenceStorage {
  getPreferredLocale(): Promise<LocaleCode | null>;
  setPreferredLocale(locale: LocaleCode): Promise<void>;
}

export interface ProfileLocalePreferenceStore {
  getPreferredLocale(profileId: string): Promise<LocaleCode | null>;
  setPreferredLocale(profileId: string, locale: LocaleCode): Promise<void>;
}

export interface ReadAloudExtension {
  readAloud(text: string, locale: LocaleCode): Promise<void>;
  stop(): void;
}

function flattenDictionary(
  dictionary: object,
  prefix = '',
  result: Record<string, unknown> = {},
): Record<string, unknown> {
  for (const [key, value] of Object.entries(dictionary)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'object' && value !== null) {
      flattenDictionary(value, path, result);
    } else {
      result[path] = value;
    }
  }
  return result;
}

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: (typeof translationResources)['en'];
    returnNull: false;
  }
}
