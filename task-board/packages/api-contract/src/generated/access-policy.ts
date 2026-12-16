// Generated from contract.prisma by @repo/database. Do not edit.
export const rolePolicies = {
  "ProjectRole": {
    "values": [
      "OWNER",
      "MANAGER",
      "CONTRIBUTOR",
      "VIEWER"
    ],
    "assignable": [
      "OWNER",
      "MANAGER",
      "CONTRIBUTOR",
      "VIEWER"
    ],
    "grants": {
      "seeConfidential": [
        "OWNER",
        "MANAGER"
      ]
    }
  },
  "MembershipStatus": {
    "values": [
      "INVITED",
      "ACTIVE",
      "SUSPENDED"
    ],
    "assignable": [
      "INVITED",
      "ACTIVE",
      "SUSPENDED"
    ],
    "grants": {}
  },
  "TaskStatus": {
    "values": [
      "TODO",
      "IN_PROGRESS",
      "BLOCKED",
      "DONE"
    ],
    "assignable": [
      "TODO",
      "IN_PROGRESS",
      "BLOCKED",
      "DONE"
    ],
    "grants": {}
  },
  "TaskPriority": {
    "values": [
      "LOW",
      "MEDIUM",
      "HIGH",
      "URGENT"
    ],
    "assignable": [
      "LOW",
      "MEDIUM",
      "HIGH",
      "URGENT"
    ],
    "grants": {}
  }
} as const;
