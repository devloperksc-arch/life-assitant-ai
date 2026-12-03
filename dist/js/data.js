// ============================================================
// TADASHI LifeOS — Real User Seed Data (All 23 Domains)
// Profile: Krishna Singh Chouhan ("Master")
// ============================================================

const DATA = {
  _profileSeedVersion: 2,

  user: {
    name: 'Krishna Singh Chouhan',
    preferredName: 'Master',
    initials: 'KC',
    age: 20,
    role: 'BTech CSE · Medicaps University',
    motto: 'Discipline should be the key',
    lifeScore: 80,
    energyScore: 75,
    timezone: 'Asia/Kolkata'
  },

  lifeState: {
    schedule: 'Weekday College Routine',
    availability: '09:00–11:00 & 18:00+',
    workload: 35,
    financialState: '₹6,000/mo allowance',
    studyLoad: 'Ready for semester setup',
    fitnessState: '6-day split active',
    activeRisks: 0,
    pendingApprovals: 0
  },

  scheduleTemplate: {
    wakeTarget: '05:00',
    sleepTarget: '23:00',
    sleepPracticalHours: 6,
    weekdayBlocks: [
      { time: '05:00 - 06:00', title: 'Wake Up & Morning Reset', type: 'routine', flexible: true },
      { time: '06:00 - 08:00', title: 'Gym + Travel', type: 'fitness', flexible: true },
      { time: '08:00 - 09:00', title: 'Breakfast Making & Lunch Prep', type: 'nutrition', flexible: true },
      { time: '09:00 - 11:00', title: 'Free / Buffer Window', type: 'buffer', flexible: true },
      { time: '11:00 - 18:00', title: 'College — Medicaps University (BTech CSE)', type: 'class', flexible: false },
      { time: '18:00 - 19:00', title: 'Evening Buffer / AI Flexible Planning', type: 'buffer', flexible: true }
    ]
  },

  tasks: [],

  goals: [],

  calendarEvents: [],

  fitness: {
    weeklyGoal: 6,
    weekDone: 0,
    currentStreak: 0,
    workouts: [],
    measurements: { weight: 68, height: 178 },
    prs: [],
    split: [
      {
        day: 1,
        name: 'Day 1 — Push / Chest',
        exercises: [
          { name: 'Incline Bench', targetSets: 4 },
          { name: 'Flat DB Press', targetSets: 3 },
          { name: 'Cable Fly', targetSets: 3 },
          { name: 'Neutral Shoulder Press', targetSets: 3 },
          { name: 'Lateral Raise', targetSets: 4 },
          { name: 'Triceps Pushdown', targetSets: 3 }
        ]
      },
      {
        day: 2,
        name: 'Day 2 — Pull',
        exercises: [
          { name: 'Lat Pulldown', targetSets: 4 },
          { name: 'Seated Cable Row', targetSets: 3 },
          { name: 'Seated Plate Row', targetSets: 3 },
          { name: 'Face Pull', targetSets: 3 },
          { name: 'Barbell Curl', targetSets: 3 },
          { name: 'Hammer Curl', targetSets: 3 }
        ]
      },
      {
        day: 3,
        name: 'Day 3 — Legs',
        exercises: [
          { name: 'Squat', targetSets: 4 },
          { name: 'Leg Press', targetSets: 3 },
          { name: 'Leg Curl', targetSets: 3 },
          { name: 'Leg Extension', targetSets: 3 },
          { name: 'Calf Raises', targetSets: 4 }
        ]
      },
      {
        day: 4,
        name: 'Day 4 — Shoulders + Upper Chest + ABS',
        exercises: [
          { name: 'Incline DB Press', targetSets: 3 },
          { name: 'Overhead Press', targetSets: 4 },
          { name: 'Lateral Raise', targetSets: 4 },
          { name: 'Pec-Deck Chest Fly', targetSets: 3 },
          { name: 'Hanging Leg Raise', targetSets: 3 },
          { name: 'Cable Crunch', targetSets: 3 }
        ]
      },
      {
        day: 5,
        name: 'Day 5 — Back',
        exercises: [
          { name: 'Lat Pulldown', targetSets: 4 },
          { name: 'Seated Cable Row', targetSets: 3 },
          { name: 'T-Bar Row', targetSets: 3 },
          { name: 'Reverse Pec Deck', targetSets: 3 },
          { name: 'Shrugs', targetSets: 3 }
        ]
      },
      {
        day: 6,
        name: 'Day 6 — Arms + Traps + ABS',
        exercises: [
          { name: 'Preacher Curl', targetSets: 3 },
          { name: 'Long-Head Biceps Curl', targetSets: 3 },
          { name: 'Hammer Curl', targetSets: 3 },
          { name: 'Triceps Pushdown', targetSets: 3 },
          { name: 'Overhead Extension', targetSets: 3 },
          { name: 'Dips', targetSets: 3 },
          { name: 'Hanging Leg Raise', targetSets: 3 },
          { name: 'Cable Crunch', targetSets: 3 },
          { name: 'Deadlift', targetSets: 3 }
        ]
      }
    ]
  },

  nutrition: {
    today: { calories: 0, target: 2400, protein: 0, proteinTarget: 130, carbs: 0, fat: 0, water: 0, waterTarget: 3.0 },
    meals: []
  },

  finance: {
    balance: 6000,
    monthlyIncome: 6000,
    monthlyExpenses: 0,
    savings: 0,
    savingsGoal: 1000,
    monthlySavingsTarget: 1000,
    travelSavingsFund: 0,
    budgets: [
      { id: 'b_food', category: 'Food', spent: 0, limit: 3000, icon: 'restaurant', color: '#6af7ba' },
      { id: 'b_other', category: 'Other & Utilities', spent: 0, limit: 3000, icon: 'account_balance_wallet', color: '#00d4ff' },
      { id: 'b_trip', category: 'Semester Trip Savings (₹1k/mo)', spent: 0, limit: 1000, icon: 'flight', color: '#d0bcff' }
    ],
    transactions: []
  },

  study: {
    subjects: [],
    assignments: []
  },

  shopping: {
    dmartList: [],
    pantryStock: [],
    wishlist: []
  },

  relationships: [
    {
      id: 1,
      name: 'Gyaneshwari Chouhan',
      role: 'Family · Mom',
      howIKnow: 'Mother · Family',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'Regular check-in',
      birthday: '',
      lastContact: '',
      notes: 'Mom & Dad Anniversary: April 20.',
      emoji: '❤️',
      color: '#f43f5e'
    },
    {
      id: 2,
      name: 'Raghuvir Singh Chouhan',
      role: 'Family · Dad',
      howIKnow: 'Father · Family',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'Regular check-in',
      birthday: '',
      lastContact: '',
      notes: 'Mom & Dad Anniversary: April 20.',
      emoji: '👨',
      color: '#3cd7ff'
    },
    {
      id: 3,
      name: 'Rajveer Singh Chouhan',
      role: 'Family · Brother',
      howIKnow: 'Younger Brother · Family',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'Family',
      birthday: '',
      lastContact: '',
      notes: '',
      emoji: '👦',
      color: '#6af7ba'
    },
    {
      id: 4,
      name: 'Harsh Bobade',
      role: 'Flatmate · Close Friend #1',
      howIKnow: 'College Close Friend & Roommate',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'Daily (Roommate)',
      birthday: 'September 29',
      lastContact: '',
      notes: 'Top 4 flatmate.',
      emoji: '🤝',
      color: '#00d4ff'
    },
    {
      id: 5,
      name: 'Om Singh',
      role: 'Flatmate · Close Friend #2',
      howIKnow: 'College Close Friend & Roommate',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'Daily (Roommate)',
      birthday: '',
      lastContact: '',
      notes: 'Top 4 flatmate.',
      emoji: '🤝',
      color: '#00d4ff'
    },
    {
      id: 6,
      name: 'Vinamra Chaurasiya',
      role: 'Flatmate · Close Friend #3',
      howIKnow: 'College Close Friend & Roommate',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'Daily (Roommate)',
      birthday: 'October 12',
      lastContact: '',
      notes: 'Top 4 flatmate.',
      emoji: '🤝',
      color: '#00d4ff'
    },
    {
      id: 7,
      name: 'Nakul Singh Yadav',
      role: 'Flatmate · Close Friend #4',
      howIKnow: 'College Close Friend & Roommate',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'Daily (Roommate)',
      birthday: 'December 1',
      lastContact: '',
      notes: 'Top 4 flatmate.',
      emoji: '🎂',
      color: '#f59e0b'
    },
    {
      id: 8,
      name: 'Chelsi Ratnawat',
      role: 'Close Friend #5',
      howIKnow: 'College Close Friend',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'College Friend',
      birthday: 'July 18',
      lastContact: '',
      notes: '',
      emoji: '👤',
      color: '#d0bcff'
    },
    {
      id: 9,
      name: 'Ananya Sikarwar',
      role: 'Close Friend #6',
      howIKnow: 'College Close Friend',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'College Friend',
      birthday: 'October 24',
      lastContact: '',
      notes: '',
      emoji: '👤',
      color: '#d0bcff'
    },
    {
      id: 10,
      name: 'Garima Choudhary',
      role: 'Close Friend #7',
      howIKnow: 'College Close Friend',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'College Friend',
      birthday: 'July 23',
      lastContact: '',
      notes: '',
      emoji: '👤',
      color: '#d0bcff'
    },
    {
      id: 11,
      name: 'Aditya Maheshwari',
      role: 'Close Friend #8',
      howIKnow: 'College Close Friend',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'College Friend',
      birthday: '',
      lastContact: '',
      notes: '',
      emoji: '👤',
      color: '#d0bcff'
    },
    {
      id: 12,
      name: 'Dhrati Pagare',
      role: 'Close Friend #9',
      howIKnow: 'College Close Friend',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'College Friend',
      birthday: 'June 30',
      lastContact: '',
      notes: '',
      emoji: '👤',
      color: '#d0bcff'
    },
    {
      id: 13,
      name: 'Kritika Patel',
      role: 'Close Friend #10',
      howIKnow: 'College Close Friend',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'College Friend',
      birthday: 'January 24',
      lastContact: '',
      notes: '',
      emoji: '👤',
      color: '#d0bcff'
    },
    {
      id: 14,
      name: 'Krishna Paliwal',
      role: 'Close Friend #11',
      howIKnow: 'College Close Friend',
      phone: '',
      whatsapp: '',
      instagram: '',
      cadence: 'College Friend',
      birthday: '',
      lastContact: '',
      notes: '',
      emoji: '👤',
      color: '#d0bcff'
    }
  ],

  homeModule: {
    livingSetup: 'Rented room with Harsh Bobade, Om Singh, Vinamra Chaurasiya & Nakul Singh Yadav',
    chores: [
      { task: 'Room & house cleaning', frequency: 'Weekly', lastDone: '', status: 'due' }
    ],
    utilities: []
  },

  vehicle: {
    make: 'Royal Enfield',
    model: 'Classic 350',
    year: 2025,
    color: '',
    plate: '',
    deliveryDate: '2025-12-04',
    engine: '349cc J-Series',
    fuel: 70,
    fuelCapacityLiters: 13,
    estimatedMileageKmpl: 25,
    odometer: 9300,
    nextServiceOdo: 10000,
    washHistory: [],
    leaveRideReminders: [],
    fuelLogs: []
  },

  travel: {
    trips: []
  },

  documents: [],

  knowledge: [],

  routines: {
    morning: [
      { task: 'Wake up & morning reset (target 05:00)', time: '05:00', done: false },
      { task: 'Gym + travel', time: '06:00', done: false },
      { task: 'Breakfast making & lunch prep', time: '08:00', done: false },
      { task: 'Free / buffer window', time: '09:00', done: false },
      { task: 'College — Medicaps University', time: '11:00', done: false }
    ],
    night: [
      { task: 'Evening buffer / wrap up college', time: '18:00', done: false },
      { task: 'Evening flexible block (planned by TADASHI)', time: '19:00', done: false },
      { task: 'Target sleep & recovery', time: '23:00', done: false }
    ],
    sleep: { target: '23:00', wake: '05:00', lastNight: 6.0 }
  },

  wellbeing: {
    todayMood: null,
    moodHistory: [],
    stressLevel: 2,
    weeklyCheckins: 0,
    breaks: [
      { time: '18:30', duration: '15 min', type: 'Football IRL / FC Mobile / Insta break' }
    ]
  },

  digitalLife: {
    subscriptions: []
  },

  entertainment: [
    { id: 1, type: 'Book', title: 'Atomic Habits', status: 'reading', progress: 0, emoji: '📖', genre: 'Habits' },
    { id: 2, type: 'Sport', title: 'Football (IRL)', status: 'active', emoji: '⚽', genre: 'Outdoor Sport' },
    { id: 3, type: 'Game', title: 'FC Mobile', status: 'active', emoji: '🎮', genre: 'Mobile Game' }
  ],

  analytics: {
    productivity: [0, 0, 0, 0, 0, 0, 0],
    spending: [0, 0, 0, 0, 0, 0, 0],
    fitness: [0, 0, 0, 0, 0, 0, 0],
    nutrition: [0, 0, 0, 0, 0, 0, 0],
    studyHours: [0, 0, 0, 0, 0, 0, 0],
    sleepHours: [6, 6, 6, 6, 6, 6, 6],
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  },

  updates: {
    systemVersion: '5.10.0',
    currentBuild: 'real-profile',
    lastCheckedAt: new Date().toISOString(),
    history: [
      {
        id: 'upd_real_profile',
        version: '5.10.0',
        timestamp: new Date().toISOString(),
        description: 'Personalized LifeOS baseline for Master (Krishna Singh Chouhan) + Dedicated PC DB & Universal Connectors',
        author: 'TADASHI LifeOS',
        filesCount: 6,
        status: 'applied'
      }
    ]
  },

  notifications: [],

  tadashiMessages: [
    {
      role: 'tadashi',
      content: 'Ready, Master. Your LifeOS is calibrated to your Medicaps University schedule, 6-day gym split, ₹6,000/month budget, Classic 350 telemetry, and real contacts. What shall we tackle first?',
      time: ''
    }
  ]
};

if (typeof window !== 'undefined') {
  window.DATA = DATA;
}
