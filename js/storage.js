/* ==========================================================================
   js/storage.js
   LocalStorage Persistence, Reusable CRUD/Search/Filter, Validation,
   Demo Data Separation, Backup/Restore, and Future Supabase Adapter Hook
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const STORAGE_KEY = 'svw_erp_database_v1';
  const SCHEMA_VERSION = 1;

  const COLLECTIONS = [
    'customers',
    'sites',
    'jobs',
    'inventory',
    'inventoryLogs',
    'equipment',
    'equipmentLogs',
    'suppliers',
    'income',
    'expenses',
    'quotations',
    'invoices'
  ];

  const ID_PREFIXES = {
    customers: 'CUST',
    sites: 'SITE',
    jobs: 'JOB',
    inventory: 'PRD',
    inventoryLogs: 'INVLOG',
    equipment: 'EQP',
    equipmentLogs: 'EQLOG',
    suppliers: 'SUP',
    income: 'INC',
    expenses: 'EXP',
    quotations: 'QTN',
    invoices: 'INV'
  };

  function getDefaultSettings() {
    return {
      businessName: 'Sri Vellingiri Workshop',
      tagline: 'Borewell Drilling & Pipe Solutions',
      address: '',
      phone: '',
      altPhone: '',
      email: '',
      gstin: '',
      logoDataUrl: '',
      currency: 'INR',
      currencySymbol: '₹',
      defaultDrillingRate: 100,
      enableTax: false,
      defaultTaxRate: 0,
      taxLabel: 'GST',
      invoicePrefix: 'INV-',
      quotationPrefix: 'QTN-',
      lowStockThreshold: 10,
      termsAndConditions:
        '1. Drilling charges are calculated on actual feet drilled.\n2. Casing pipe and borewell accessories are billed based on site consumption.\n3. Water yield depends on underground geological strata.\n4. Payment terms: 50% advance before rig mobilization, balance on completion.',
      activeUser: {
        name: 'Workshop Admin',
        role: 'Owner / Admin'
      }
    };
  }

  function createEmptyDatabase() {
    const db = {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      settings: getDefaultSettings(),
      counters: {}
    };
    COLLECTIONS.forEach((col) => {
      db[col] = [];
      db.counters[col] = 0;
    });
    return db;
  }

  function formatDateOffset(daysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString().slice(0, 10);
  }

  function createDemoDatabase() {
    const db = createEmptyDatabase();

    db.customers = [
      {
        id: 'CUST-0001',
        name: 'Muruganandham K',
        mobile: '9842201145',
        altPhone: '9842201146',
        address: '14/2 Thondamuthur Main Road',
        village: 'Thondamuthur',
        district: 'Coimbatore',
        siteLocation: 'Survey No 42/B, Coconut Farm',
        customerType: 'Agricultural',
        notes: '3-acre coconut grove, requires 6.5-inch high-depth borewell.',
        registrationDate: formatDateOffset(45),
        isDemo: true
      },
      {
        id: 'CUST-0002',
        name: 'Senthil Kumar R',
        mobile: '9443188210',
        altPhone: '',
        address: '88 Pollachi Highway',
        village: 'Kinathukadavu',
        district: 'Coimbatore',
        siteLocation: 'Plot 12, Green Valley Layout',
        customerType: 'Residential',
        notes: 'New residential villa construction water supply.',
        registrationDate: formatDateOffset(28),
        isDemo: true
      },
      {
        id: 'CUST-0003',
        name: 'Kovai Agro Mills Pvt Ltd',
        mobile: '9789455300',
        altPhone: '04222456789',
        address: 'SIDCO Industrial Estate Phase II',
        village: 'Kurichi',
        district: 'Coimbatore',
        siteLocation: 'Plant B Rear Yard',
        customerType: 'Industrial',
        notes: 'Requires steady process water supply and heavy-duty PVC casing.',
        registrationDate: formatDateOffset(16),
        isDemo: true
      },
      {
        id: 'CUST-0004',
        name: 'Palanisamy Gounder',
        mobile: '9942077612',
        altPhone: '',
        address: '45 West Car Street',
        village: 'Annur',
        district: 'Coimbatore',
        siteLocation: 'Banana Plantation East Gate',
        customerType: 'Agricultural',
        notes: 'Follow-up customer for second borewell point.',
        registrationDate: formatDateOffset(5),
        isDemo: true
      }
    ];

    db.sites = [
      {
        id: 'SITE-0001',
        customerId: 'CUST-0001',
        address: 'Survey No 42/B, Thondamuthur',
        village: 'Thondamuthur',
        district: 'Coimbatore',
        gpsLocation: '10.9905, 76.8273',
        borewellLocation: 'North-East Corner near Pump Shed',
        visitDate: formatDateOffset(42),
        inspectionNotes: 'Hard granite strata expected after 60 ft. Rig approach road is 14 ft wide.',
        status: 'Completed',
        isDemo: true
      },
      {
        id: 'SITE-0002',
        customerId: 'CUST-0002',
        address: 'Plot 12, Green Valley Layout',
        village: 'Kinathukadavu',
        district: 'Coimbatore',
        gpsLocation: '',
        borewellLocation: 'South-West Sump Point',
        visitDate: formatDateOffset(10),
        inspectionNotes: 'Residential plot cleared; overhead power line 25 ft away — safe for mast.',
        status: 'Drilling Active',
        isDemo: true
      },
      {
        id: 'SITE-0003',
        customerId: 'CUST-0003',
        address: 'SIDCO Phase II, Plant B',
        village: 'Kurichi',
        district: 'Coimbatore',
        gpsLocation: '10.9312, 76.9688',
        borewellLocation: 'Loading Bay West Side',
        visitDate: formatDateOffset(4),
        inspectionNotes: 'Geologist marked 2 points; Point A selected for 800 ft target.',
        status: 'Approved',
        isDemo: true
      }
    ];

    db.suppliers = [
      {
        id: 'SUP-0001',
        name: 'Sakthi Polymers & Pipes',
        contactNumber: '9842290011',
        address: 'Avinashi Road, Peelamedu, Coimbatore',
        productsSupplied: 'PVC Pipes, Casing Pipes, Borewell Column Pipes',
        notes: 'Primary wholesale supplier for ISI casing pipes.',
        openingBalance: 0,
        isDemo: true
      },
      {
        id: 'SUP-0002',
        name: 'Velliangiri Hardware & Hydraulics',
        contactNumber: '9443055421',
        address: 'Mettupalayam Road, Coimbatore',
        productsSupplied: 'DTH Bits, Couplings, GI Fittings, Hydraulic Hoses',
        notes: 'Supplies drilling consumables and workshop spares.',
        openingBalance: 0,
        isDemo: true
      }
    ];

    db.inventory = [
      {
        id: 'PRD-0001',
        name: '7" PVC Blue Casing Pipe (Medium)',
        category: 'Casing Pipes',
        pipeMaterial: 'uPVC',
        diameterSize: '7 inch (175mm)',
        lengthPerPiece: 20,
        unit: 'Feet',
        quantity: 320,
        minStockLevel: 120,
        purchasePrice: 210,
        sellingPrice: 260,
        supplierId: 'SUP-0001',
        purchaseDate: formatDateOffset(35),
        notes: 'Standard borewell top casing per foot rate.',
        isDemo: true
      },
      {
        id: 'PRD-0002',
        name: '5" PVC Slotted Casing Pipe',
        category: 'PVC Pipes',
        pipeMaterial: 'uPVC',
        diameterSize: '5 inch (125mm)',
        lengthPerPiece: 20,
        unit: 'Feet',
        quantity: 80,
        minStockLevel: 100,
        purchasePrice: 155,
        sellingPrice: 195,
        supplierId: 'SUP-0001',
        purchaseDate: formatDateOffset(25),
        notes: 'Low stock alert example — reorder soon.',
        isDemo: true
      },
      {
        id: 'PRD-0003',
        name: '1.5" HDPE Submersible Column Pipe',
        category: 'HDPE Pipes',
        pipeMaterial: 'HDPE',
        diameterSize: '1.5 inch',
        lengthPerPiece: 10,
        unit: 'Piece',
        quantity: 45,
        minStockLevel: 15,
        purchasePrice: 780,
        sellingPrice: 950,
        supplierId: 'SUP-0001',
        purchaseDate: formatDateOffset(20),
        notes: '10 ft threaded column pipe piece.',
        isDemo: true
      },
      {
        id: 'PRD-0004',
        name: '7" Heavy Cast Iron Bore Cap & Clamp Set',
        category: 'Pump Accessories',
        pipeMaterial: 'Cast Iron',
        diameterSize: '7 inch',
        lengthPerPiece: 1,
        unit: 'Set',
        quantity: 6,
        minStockLevel: 10,
        purchasePrice: 520,
        sellingPrice: 700,
        supplierId: 'SUP-0002',
        purchaseDate: formatDateOffset(18),
        notes: 'Borewell head seal & clamp set.',
        isDemo: true
      },
      {
        id: 'PRD-0005',
        name: '1.5" SS Heavy Coupling',
        category: 'Couplings',
        pipeMaterial: 'Stainless Steel',
        diameterSize: '1.5 inch',
        lengthPerPiece: 1,
        unit: 'Piece',
        quantity: 38,
        minStockLevel: 12,
        purchasePrice: 190,
        sellingPrice: 250,
        supplierId: 'SUP-0002',
        purchaseDate: formatDateOffset(12),
        notes: 'Corrosion-resistant coupler.',
        isDemo: true
      }
    ];

    db.equipment = [
      {
        id: 'EQP-0001',
        name: 'Atlas Hydraulic DTH Rig #1',
        machineType: 'Hydraulic Drilling Rig',
        model: 'SVW-DTH-1200',
        serialNumber: 'RIG-2022-014',
        purchaseDate: '2022-06-15',
        purchaseCost: 4850000,
        condition: 'Good',
        maintenanceDate: formatDateOffset(22),
        nextServiceDate: formatDateOffset(-8),
        status: 'In Use',
        notes: 'Mounted on 12-wheel Ashok Leyland carrier.',
        isDemo: true
      },
      {
        id: 'EQP-0002',
        name: 'ELGi 1100 CFM Compressor Unit',
        machineType: 'Compressor Unit',
        model: 'PG-1100-300',
        serialNumber: 'CMP-2023-088',
        purchaseDate: '2023-03-10',
        purchaseCost: 1950000,
        condition: 'Excellent',
        maintenanceDate: formatDateOffset(40),
        nextServiceDate: formatDateOffset(2),
        status: 'Available',
        notes: 'Service due reminder active.',
        isDemo: true
      },
      {
        id: 'EQP-0003',
        name: '6.5" High-Pressure DTH Hammer & Bit Set',
        machineType: 'DTH Hammer & Bits',
        model: 'HD-65-PRO',
        serialNumber: 'DTH-2024-301',
        purchaseDate: '2024-01-20',
        purchaseCost: 145000,
        condition: 'Good',
        maintenanceDate: formatDateOffset(10),
        nextServiceDate: formatDateOffset(-20),
        status: 'Available',
        notes: 'Button bit sharpened recently.',
        isDemo: true
      }
    ];

    db.jobs = [
      {
        id: 'JOB-0001',
        customerId: 'CUST-0001',
        siteId: 'SITE-0001',
        jobDate: formatDateOffset(38),
        siteLocation: 'Survey No 42/B, Coconut Farm',
        village: 'Thondamuthur',
        district: 'Coimbatore',
        borewellType: '6.5 Inch Agricultural',
        equipmentId: 'EQP-0001',
        machineDetails: 'Atlas Hydraulic DTH Rig #1 (SVW-DTH-1200)',
        operatorName: 'Karthik S',
        status: 'Completed',
        startingDepth: 0,
        finalDepth: 550,
        diameterInches: 6.5,
        ratePerFoot: 100,
        totalDrillingCost: 55000,
        additionalCharges: 2500,
        discount: 0,
        startDate: formatDateOffset(38),
        completionDate: formatDateOffset(37),
        waterAvailability: 'High Yield (3+ inch)',
        waterDepthFeet: 380,
        casingDepthFeet: 80,
        materialsUsed: [
          {
            id: 'MU-001',
            productId: 'PRD-0001',
            productName: '7" PVC Blue Casing Pipe (Medium)',
            quantity: 80,
            unit: 'Feet',
            purchasePrice: 210,
            sellingPrice: 260,
            totalBilled: 20800,
            totalCost: 16800
          },
          {
            id: 'MU-002',
            productId: 'PRD-0004',
            productName: '7" Heavy Cast Iron Bore Cap & Clamp Set',
            quantity: 1,
            unit: 'Set',
            purchasePrice: 520,
            sellingPrice: 700,
            totalBilled: 700,
            totalCost: 520
          }
        ],
        notes: 'Strong water strike at 380 ft and 490 ft.',
        isDemo: true
      },
      {
        id: 'JOB-0002',
        customerId: 'CUST-0002',
        siteId: 'SITE-0002',
        jobDate: formatDateOffset(4),
        siteLocation: 'Plot 12, Green Valley Layout',
        village: 'Kinathukadavu',
        district: 'Coimbatore',
        borewellType: '4.5 Inch Domestic',
        equipmentId: 'EQP-0001',
        machineDetails: 'Atlas Hydraulic DTH Rig #1 (SVW-DTH-1200)',
        operatorName: 'Karthik S',
        status: 'In Progress',
        startingDepth: 0,
        finalDepth: 420,
        diameterInches: 4.5,
        ratePerFoot: 95,
        totalDrillingCost: 39900,
        additionalCharges: 1500,
        discount: 0,
        startDate: formatDateOffset(3),
        completionDate: '',
        waterAvailability: 'Moderate Yield (1.5-2.5 inch)',
        waterDepthFeet: 310,
        casingDepthFeet: 60,
        materialsUsed: [
          {
            id: 'MU-003',
            productId: 'PRD-0002',
            productName: '5" PVC Slotted Casing Pipe',
            quantity: 60,
            unit: 'Feet',
            purchasePrice: 155,
            sellingPrice: 195,
            totalBilled: 11700,
            totalCost: 9300
          }
        ],
        notes: 'Currently flushing and finishing final 30 ft.',
        isDemo: true
      },
      {
        id: 'JOB-0003',
        customerId: 'CUST-0003',
        siteId: 'SITE-0003',
        jobDate: formatDateOffset(1),
        siteLocation: 'Plant B Rear Yard',
        village: 'Kurichi',
        district: 'Coimbatore',
        borewellType: '6.5 Inch Industrial',
        equipmentId: 'EQP-0002',
        machineDetails: 'ELGi 1100 CFM Compressor Unit',
        operatorName: 'Prakash M',
        status: 'Scheduled',
        startingDepth: 0,
        finalDepth: 650,
        diameterInches: 6.5,
        ratePerFoot: 115,
        totalDrillingCost: 74750,
        additionalCharges: 3000,
        discount: 0,
        startDate: formatDateOffset(-2),
        completionDate: '',
        waterAvailability: 'Not Checked',
        waterDepthFeet: 0,
        casingDepthFeet: 100,
        materialsUsed: [],
        notes: 'Scheduled mobilization after quotation acceptance.',
        isDemo: true
      }
    ];

    db.quotations = [
      {
        id: 'QTN-0001',
        quotationNumber: 'QTN-0001',
        date: formatDateOffset(6),
        validityDate: formatDateOffset(-14),
        customerId: 'CUST-0003',
        siteId: 'SITE-0003',
        borewellType: '6.5 Inch Industrial',
        diameterInches: 6.5,
        startingDepth: 0,
        estimatedDepth: 650,
        drillingRate: 115,
        pipeMaterials: [
          {
            productId: 'PRD-0001',
            name: '7" PVC Blue Casing Pipe (Medium)',
            quantity: 100,
            unit: 'Feet',
            rate: 260,
            amount: 26000
          }
        ],
        labourCharges: 2000,
        transportCharges: 3000,
        additionalCharges: 0,
        discount: 1500,
        taxEnabled: false,
        taxRate: 0,
        taxAmount: 0,
        subtotal: 104250,
        finalAmount: 104250,
        terms: db.settings.termsAndConditions,
        status: 'Converted',
        convertedJobId: 'JOB-0003',
        notes: 'Converted to JOB-0003.',
        isDemo: true
      },
      {
        id: 'QTN-0002',
        quotationNumber: 'QTN-0002',
        date: formatDateOffset(2),
        validityDate: formatDateOffset(-13),
        customerId: 'CUST-0004',
        siteId: '',
        borewellType: '6.5 Inch Agricultural',
        diameterInches: 6.5,
        startingDepth: 0,
        estimatedDepth: 500,
        drillingRate: 100,
        pipeMaterials: [
          {
            productId: 'PRD-0001',
            name: '7" PVC Blue Casing Pipe (Medium)',
            quantity: 60,
            unit: 'Feet',
            rate: 260,
            amount: 15600
          }
        ],
        labourCharges: 1500,
        transportCharges: 2000,
        additionalCharges: 0,
        discount: 0,
        taxEnabled: false,
        taxRate: 0,
        taxAmount: 0,
        subtotal: 69100,
        finalAmount: 69100,
        terms: db.settings.termsAndConditions,
        status: 'Accepted',
        convertedJobId: '',
        notes: 'Customer approved quote; ready to convert to job.',
        isDemo: true
      }
    ];

    db.invoices = [
      {
        id: 'INV-0001',
        invoiceNumber: 'INV-0001',
        date: formatDateOffset(36),
        dueDate: formatDateOffset(26),
        customerId: 'CUST-0001',
        jobId: 'JOB-0001',
        drillingCharges: 55000,
        materialCharges: 21500,
        labourCharges: 1500,
        transportCharges: 1000,
        otherCharges: 0,
        discount: 0,
        taxEnabled: false,
        taxRate: 0,
        taxAmount: 0,
        totalAmount: 79000,
        notes: 'Complete billing for 550 ft agricultural borewell at Thondamuthur.',
        isDemo: true
      },
      {
        id: 'INV-0002',
        invoiceNumber: 'INV-0002',
        date: formatDateOffset(2),
        dueDate: formatDateOffset(-10),
        customerId: 'CUST-0002',
        jobId: 'JOB-0002',
        drillingCharges: 39900,
        materialCharges: 11700,
        labourCharges: 1500,
        transportCharges: 0,
        otherCharges: 0,
        discount: 0,
        taxEnabled: false,
        taxRate: 0,
        taxAmount: 0,
        totalAmount: 53100,
        notes: 'Progress invoice for Kinathukadavu residential borewell.',
        isDemo: true
      }
    ];

    db.income = [
      {
        id: 'INC-0001',
        customerId: 'CUST-0001',
        jobId: 'JOB-0001',
        invoiceId: 'INV-0001',
        category: 'Borewell Drilling Charges',
        paymentType: 'Advance',
        amount: 30000,
        date: formatDateOffset(39),
        method: 'UPI',
        referenceNo: 'UPI-442918',
        description: 'Advance before rig arrival at Thondamuthur',
        isDemo: true
      },
      {
        id: 'INC-0002',
        customerId: 'CUST-0001',
        jobId: 'JOB-0001',
        invoiceId: 'INV-0001',
        category: 'Borewell Drilling Charges',
        paymentType: 'Final',
        amount: 49000,
        date: formatDateOffset(35),
        method: 'Bank Transfer',
        referenceNo: 'NEFT-88321',
        description: 'Final settlement for INV-0001',
        isDemo: true
      },
      {
        id: 'INC-0003',
        customerId: 'CUST-0002',
        jobId: 'JOB-0002',
        invoiceId: 'INV-0002',
        category: 'Borewell Drilling Charges',
        paymentType: 'Advance',
        amount: 25000,
        date: formatDateOffset(4),
        method: 'Cash',
        referenceNo: 'RCPT-102',
        description: 'Advance received for Kinathukadavu job',
        isDemo: true
      },
      {
        id: 'INC-0004',
        customerId: 'CUST-0004',
        jobId: '',
        invoiceId: '',
        category: 'Pipe Sales',
        paymentType: 'Direct Sale',
        amount: 9500,
        date: formatDateOffset(14),
        method: 'Cash',
        referenceNo: 'COUNTER-09',
        description: 'Direct sale of 10 HDPE column pipes',
        isDemo: true
      }
    ];

    db.expenses = [
      {
        id: 'EXP-0001',
        category: 'Fuel Expenses',
        jobId: 'JOB-0001',
        supplierId: '',
        equipmentId: 'EQP-0001',
        amount: 18500,
        date: formatDateOffset(38),
        method: 'Cash',
        receiptRef: 'DSL-991',
        description: 'Diesel for rig & compressor — Thondamuthur job',
        isDemo: true
      },
      {
        id: 'EXP-0002',
        category: 'Labour Charges',
        jobId: 'JOB-0001',
        supplierId: '',
        equipmentId: '',
        amount: 6500,
        date: formatDateOffset(37),
        method: 'Cash',
        receiptRef: 'BATA-11',
        description: 'Rig crew bata & helper wages (JOB-0001)',
        isDemo: true
      },
      {
        id: 'EXP-0003',
        category: 'Pipe Purchases',
        jobId: '',
        supplierId: 'SUP-0001',
        equipmentId: '',
        amount: 42000,
        date: formatDateOffset(25),
        method: 'Bank Transfer',
        receiptRef: 'SP-INV-771',
        description: 'Batch purchase of 5" and 7" PVC casing pipes',
        isDemo: true
      },
      {
        id: 'EXP-0004',
        category: 'Fuel Expenses',
        jobId: 'JOB-0002',
        supplierId: '',
        equipmentId: 'EQP-0001',
        amount: 12400,
        date: formatDateOffset(3),
        method: 'UPI',
        receiptRef: 'FUEL-312',
        description: 'Diesel refill for Kinathukadavu drilling',
        isDemo: true
      },
      {
        id: 'EXP-0005',
        category: 'Machine Maintenance',
        jobId: '',
        supplierId: 'SUP-0002',
        equipmentId: 'EQP-0001',
        amount: 8200,
        date: formatDateOffset(22),
        method: 'UPI',
        receiptRef: 'HYD-550',
        description: 'Hydraulic filter & hose replacement',
        isDemo: true
      }
    ];

    db.inventoryLogs = [
      {
        id: 'INVLOG-0001',
        productId: 'PRD-0001',
        date: formatDateOffset(40),
        type: 'Stock In',
        quantityDelta: 120,
        previousQty: 280,
        newQty: 400,
        unitCost: 210,
        totalValue: 25200,
        supplierId: 'SUP-0001',
        jobId: '',
        authorizedBy: 'Workshop Admin',
        reason: 'Purchased 7" casing batch from Sakthi Polymers & Pipes',
        isDemo: true
      },
      {
        id: 'INVLOG-0002',
        productId: 'PRD-0001',
        date: formatDateOffset(38),
        type: 'Job Usage',
        quantityDelta: -80,
        previousQty: 400,
        newQty: 320,
        unitCost: 210,
        totalValue: 16800,
        supplierId: '',
        jobId: 'JOB-0001',
        authorizedBy: 'Karthik S',
        reason: 'Used on Borewell Job JOB-0001',
        isDemo: true
      },
      {
        id: 'INVLOG-0003',
        productId: 'PRD-0002',
        date: formatDateOffset(25),
        type: 'Stock In',
        quantityDelta: 140,
        previousQty: 0,
        newQty: 140,
        unitCost: 155,
        totalValue: 21700,
        supplierId: 'SUP-0001',
        jobId: '',
        authorizedBy: 'Workshop Admin',
        reason: 'Purchased from Sakthi Polymers & Pipes (Bill SP-INV-771)',
        isDemo: true
      },
      {
        id: 'INVLOG-0004',
        productId: 'PRD-0002',
        date: formatDateOffset(3),
        type: 'Job Usage',
        quantityDelta: -60,
        previousQty: 140,
        newQty: 80,
        unitCost: 155,
        totalValue: 9300,
        supplierId: '',
        jobId: 'JOB-0002',
        authorizedBy: 'Karthik S',
        reason: 'Used on Borewell Job JOB-0002',
        isDemo: true
      },
      {
        id: 'INVLOG-0005',
        productId: 'PRD-0005',
        date: formatDateOffset(12),
        type: 'Stock In',
        quantityDelta: 38,
        previousQty: 0,
        newQty: 38,
        unitCost: 190,
        totalValue: 7220,
        supplierId: 'SUP-0002',
        jobId: '',
        authorizedBy: 'Workshop Admin',
        reason: 'SS couplings batch from Velliangiri Hardware',
        isDemo: true
      },
      {
        id: 'INVLOG-0006',
        productId: 'PRD-0004',
        date: formatDateOffset(18),
        type: 'Stock In',
        quantityDelta: 7,
        previousQty: 0,
        newQty: 7,
        unitCost: 520,
        totalValue: 3640,
        supplierId: 'SUP-0002',
        jobId: '',
        authorizedBy: 'Workshop Admin',
        reason: 'Cast iron bore caps & clamps from Velliangiri Hardware',
        isDemo: true
      }
    ];

    db.equipmentLogs = [
      {
        id: 'EQLOG-0001',
        equipmentId: 'EQP-0001',
        date: formatDateOffset(22),
        type: 'Repair',
        description: 'Hydraulic return line hose & oil filter replacement',
        cost: 8200,
        expenseId: 'EXP-0005',
        nextServiceDate: formatDateOffset(-8),
        performedBy: 'Workshop Mechanic',
        isDemo: true
      }
    ];

    // Sync counters to highest existing numeric suffixes
    COLLECTIONS.forEach((col) => {
      let maxNum = 0;
      db[col].forEach((row) => {
        const m = String(row.id || '').match(/(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      });
      db.counters[col] = maxNum;
    });

    return db;
  }

  function loadDatabase() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const demoDb = createDemoDatabase();
        saveDatabase(demoDb);
        return demoDb;
      }
      const parsed = JSON.parse(raw);
      return normalizeDatabase(parsed);
    } catch (err) {
      console.error('Failed to load database from LocalStorage:', err);
      const fallback = createEmptyDatabase();
      return fallback;
    }
  }

  function normalizeDatabase(raw) {
    const base = createEmptyDatabase();
    if (!raw || typeof raw !== 'object') return base;
    base.schemaVersion = raw.schemaVersion || SCHEMA_VERSION;
    base.updatedAt = raw.updatedAt || new Date().toISOString();
    base.settings = Object.assign(getDefaultSettings(), raw.settings || {});
    base.settings.activeUser = Object.assign(
      getDefaultSettings().activeUser,
      (raw.settings && raw.settings.activeUser) || {}
    );
    COLLECTIONS.forEach((col) => {
      base[col] = Array.isArray(raw[col]) ? raw[col] : [];
      let maxNum = Number((raw.counters && raw.counters[col]) || 0);
      base[col].forEach((row) => {
        const m = String(row.id || '').match(/(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      });
      base.counters[col] = maxNum;
    });
    return base;
  }

  let _db = null;

  function getDb() {
    if (!_db) {
      _db = loadDatabase();
    }
    return _db;
  }

  function saveDatabase(db) {
    const target = db || getDb();
    target.updatedAt = new Date().toISOString();
    _db = target;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(target));
    } catch (err) {
      console.error('Failed to save to LocalStorage:', err);
      if (SVW.UI && SVW.UI.toast) {
        SVW.UI.toast('Storage quota exceeded! Please export a backup.', 'danger');
      }
    }
    return target;
  }

  function generateId(collection, customPrefix) {
    const db = getDb();
    db.counters[collection] = (db.counters[collection] || 0) + 1;
    const prefix = customPrefix || ID_PREFIXES[collection] || 'REC';
    const padded = String(db.counters[collection]).padStart(4, '0');
    const cleanPrefix = prefix.endsWith('-') ? prefix : prefix + '-';
    return cleanPrefix + padded;
  }

  // Reusable CRUD & Query Helpers
  function getAll(collection) {
    const db = getDb();
    return Array.isArray(db[collection]) ? db[collection].slice() : [];
  }

  function getById(collection, id) {
    if (!id) return null;
    const db = getDb();
    return (db[collection] || []).find((item) => item.id === id) || null;
  }

  function create(collection, record, customPrefix) {
    const db = getDb();
    if (!Array.isArray(db[collection])) {
      throw new Error('Unknown collection: ' + collection);
    }
    const newRecord = Object.assign({}, record, {
      id: record.id || generateId(collection, customPrefix),
      createdAt: record.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isDemo: record.isDemo === true ? true : false
    });
    db[collection].unshift(newRecord);
    saveDatabase(db);
    return newRecord;
  }

  function update(collection, id, patch) {
    const db = getDb();
    const list = db[collection] || [];
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) return null;
    const updated = Object.assign({}, list[idx], patch, {
      id: list[idx].id,
      updatedAt: new Date().toISOString()
    });
    list[idx] = updated;
    saveDatabase(db);
    return updated;
  }

  function remove(collection, id) {
    const db = getDb();
    const list = db[collection] || [];
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    list.splice(idx, 1);
    saveDatabase(db);
    return true;
  }

  function search(collection, query, fields) {
    const list = getAll(collection);
    const q = String(query || '').trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => {
      const targetFields = fields && fields.length ? fields : Object.keys(item);
      return targetFields.some((f) => {
        const val = item[f];
        return val !== null && val !== undefined && String(val).toLowerCase().includes(q);
      });
    });
  }

  function filter(collection, predicateFn) {
    return getAll(collection).filter(predicateFn);
  }

  function getSettings() {
    return Object.assign({}, getDb().settings);
  }

  function updateSettings(patch) {
    const db = getDb();
    db.settings = Object.assign({}, db.settings, patch);
    if (patch.activeUser) {
      db.settings.activeUser = Object.assign({}, db.settings.activeUser, patch.activeUser);
    }
    saveDatabase(db);
    return db.settings;
  }

  function hasDemoData() {
    const db = getDb();
    return COLLECTIONS.some((col) => db[col].some((r) => r.isDemo === true));
  }

  function clearDemoData() {
    const db = getDb();
    COLLECTIONS.forEach((col) => {
      db[col] = db[col].filter((r) => r.isDemo !== true);
    });
    saveDatabase(db);
    return true;
  }

  function loadDemoData() {
    const db = getDb();
    const demo = createDemoDatabase();
    COLLECTIONS.forEach((col) => {
      const existingReal = db[col].filter((r) => r.isDemo !== true);
      const existingIds = new Set(existingReal.map((r) => r.id));
      const nonConflictingDemo = demo[col].filter((r) => !existingIds.has(r.id));
      db[col] = existingReal.concat(nonConflictingDemo);
    });
    saveDatabase(db);
    return true;
  }

  function resetAllData() {
    const fresh = createEmptyDatabase();
    saveDatabase(fresh);
    return fresh;
  }

  function exportJSON() {
    const db = getDb();
    return JSON.stringify(
      {
        app: 'Sri Vellingiri Workshop ERP',
        vendor: 'ZENTIVO DIGITAL',
        exportedAt: new Date().toISOString(),
        data: db
      },
      null,
      2
    );
  }

  function validateImportPayload(payload) {
    if (!payload || typeof payload !== 'object') {
      return { valid: false, error: 'Invalid JSON file format.' };
    }
    const candidate = payload.data && typeof payload.data === 'object' ? payload.data : payload;
    const hasAtLeastOneCollection = COLLECTIONS.some((col) => Array.isArray(candidate[col]));
    if (!hasAtLeastOneCollection) {
      return {
        valid: false,
        error: 'Backup file does not contain valid workshop data collections.'
      };
    }
    for (const col of COLLECTIONS) {
      if (candidate[col] !== undefined && !Array.isArray(candidate[col])) {
        return { valid: false, error: 'Invalid array structure for collection: ' + col };
      }
      if (Array.isArray(candidate[col])) {
        for (const row of candidate[col]) {
          if (!row || typeof row !== 'object' || !row.id) {
            return {
              valid: false,
              error: 'Invalid record missing unique ID in collection: ' + col
            };
          }
        }
      }
    }
    return { valid: true, normalized: normalizeDatabase(candidate) };
  }

  function importJSON(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      return { ok: false, error: 'File is not valid JSON.' };
    }
    const check = validateImportPayload(parsed);
    if (!check.valid) {
      return { ok: false, error: check.error };
    }
    saveDatabase(check.normalized);
    return { ok: true };
  }

  // Future Supabase Adapter Architecture Hook
  SVW.BackendAdapter = {
    mode: 'localStorage',
    isCloudAuthenticated: false,
    notes:
      'LocalStorage handles single-browser persistence for Phase 1 frontend. Replace SVW.Storage CRUD methods with async Supabase client queries + Auth JWT + PostgreSQL Row Level Security policies in cloud deployment.'
  };

  SVW.Storage = {
    COLLECTIONS,
    getDb,
    saveDatabase,
    generateId,
    getAll,
    getById,
    create,
    update,
    remove,
    search,
    filter,
    getSettings,
    updateSettings,
    hasDemoData,
    clearDemoData,
    loadDemoData,
    resetAllData,
    exportJSON,
    importJSON,
    validateImportPayload
  };
})(window);
