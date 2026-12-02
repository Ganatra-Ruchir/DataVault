'use strict';
const test=require('node:test'),assert=require('node:assert/strict');const {semanticAnalysis}=require('../semantic-analysis.js');
const fixtures=[
  {
    "domain": "attendance",
    "headers": [
      "employee_id",
      "date",
      "attendance_status"
    ],
    "rows": [
      [
        "E1",
        "2026-01-01",
        "Present"
      ],
      [
        "E2",
        "2026-01-01",
        "Absent"
      ],
      [
        "E3",
        "2026-01-01",
        "Holiday"
      ]
    ],
    "expected": {
      "Unique people": 3,
      "Present records": 1,
      "Absent records": 1,
      "Recorded P/A rate": 50
    }
  },
  {
    "domain": "attendance",
    "headers": [
      "employee_id",
      "date",
      "attendance_status"
    ],
    "rows": [
      [
        "E1",
        "2026-01-01",
        "P"
      ],
      [
        "E2",
        "2026-01-01",
        "A"
      ]
    ],
    "absent": [
      "Recorded P/A rate"
    ],
    "expected": {
      "Unmapped statuses": 2
    }
  },
  {
    "domain": "attendance",
    "headers": [
      "employee_id",
      "2026-01-01",
      "2026-01-02"
    ],
    "rows": [
      [
        "E1",
        "P",
        "A"
      ],
      [
        "E2",
        "P",
        "H"
      ]
    ],
    "confirm": true,
    "expected": {
      "Recorded P/A rate": 66.66666666666667,
      "Present records": 2,
      "Absent records": 1
    }
  },
  {
    "domain": "attendance",
    "headers": [
      "employee_id",
      "date",
      "attendance_status"
    ],
    "rows": [
      [
        "E1",
        "2026-01-01",
        "Present"
      ],
      [
        "E1",
        "2026-01-01",
        "Present"
      ],
      [
        "E2",
        "2026-01-01",
        "Absent"
      ]
    ],
    "absent": [
      "Recorded P/A rate"
    ]
  },
  {
    "domain": "attendance",
    "headers": [
      "employee_id",
      "date",
      "attendance_status"
    ],
    "rows": [
      [
        "E1",
        "2026-01-01",
        ""
      ],
      [
        "E2",
        "2026-01-01",
        "Absent"
      ]
    ],
    "expected": {
      "Missing statuses": 1,
      "Recorded P/A rate": 0
    }
  },
  {
    "domain": "sales",
    "headers": [
      "order_id",
      "product",
      "quantity",
      "unit_price"
    ],
    "rows": [
      [
        "1",
        "x",
        "2",
        "10"
      ],
      [
        "1",
        "y",
        "3",
        "5"
      ],
      [
        "2",
        "x",
        "-1",
        "10"
      ]
    ],
    "expected": {
      "Unique orders / invoices": 2,
      "Recorded units": 4,
      "Quantity × unit price": 25
    }
  },
  {
    "domain": "education",
    "headers": [
      "student_id",
      "subject",
      "marks",
      "maximum_marks"
    ],
    "rows": [
      [
        "s1",
        "math",
        "20",
        "40"
      ],
      [
        "s2",
        "math",
        "90",
        "100"
      ],
      [
        "s3",
        "math",
        "200",
        "100"
      ]
    ],
    "expected": {
      "Average score %": 70,
      "Unique learners": 3
    }
  },
  {
    "domain": "education",
    "headers": [
      "student_id",
      "marks",
      "maximum_marks"
    ],
    "rows": [
      [
        "s1",
        20,
        0
      ],
      [
        "s2",
        -1,
        50
      ]
    ],
    "absent": [
      "Average score %"
    ]
  },
  {
    "domain": "healthcare",
    "headers": [
      "patient_id",
      "visit_id",
      "diagnosis"
    ],
    "rows": [
      [
        "p1",
        "v1",
        "x"
      ],
      [
        "p1",
        "v2",
        "y"
      ],
      [
        "p2",
        "v3",
        "x"
      ]
    ],
    "expected": {
      "Unique patients / cases": 2,
      "Distinct encounters": 3
    }
  },
  {
    "domain": "finance",
    "headers": [
      "account_id",
      "debit",
      "credit",
      "balance"
    ],
    "rows": [
      [
        "a",
        20,
        3,
        100
      ],
      [
        "a",
        30,
        4,
        110
      ]
    ],
    "expected": {
      "Recorded debits": 50,
      "Recorded credits": 7
    },
    "absent": [
      "Recorded balance",
      "Total balance"
    ]
  },
  {
    "domain": "livelihood",
    "headers": [
      "beneficiary_id",
      "batch",
      "income"
    ],
    "rows": [
      [
        "B1",
        "b1",
        100
      ],
      [
        "B1",
        "b1",
        200
      ],
      [
        "B2",
        "b2",
        0
      ],
      [
        "B3",
        "b2",
        ""
      ]
    ],
    "expected": {
      "Unique participants": 3,
      "Recorded income total": 300,
      "Distinct positive-income earners": 1
    }
  },
  {
    "domain": "general",
    "headers": [
      "foo",
      "bar"
    ],
    "rows": [
      [
        1,
        2
      ]
    ],
    "expected": {},
    "empty": true
  }
];
for(const [i,f] of fixtures.entries())test(f.domain+' semantic fixture '+(i+1),()=>{let out=semanticAnalysis(f.domain,f.headers,f.rows,f.confirm),cards=new Map(out.cards.map(c=>[c.label,c.value]));for(let [k,v] of Object.entries(f.expected??{})){assert.ok(cards.has(k),k);assert.ok(Math.abs(cards.get(k)-v)<1e-9,k+' value');}for(let k of f.absent??[])assert.equal(cards.has(k),false,k+' withheld');if(f.empty)assert.equal(cards.size,0);});
