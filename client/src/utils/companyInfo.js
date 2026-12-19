/**
 * companyInfo.js — Single Source of Truth for Neevevara Corporate & Branch Details
 *
 * Sourced strictly from client-approved corporate identity details.
 */

export const COMPANY_INFO = {
  name: 'Neevevara Private Limited',
  shortName: 'Neevevara',
  email: 'info@neevevara.com',
  website: 'https://www.neevevara.com',
  websiteLabel: 'www.neevevara.com',

  whatsappNumber: '918340196153',
  inspectionSupportPhone: '+91 83401 96153',
  inspectionSupportEmail: 'inspections@neevevara.com',

  // Provisional support hours — confirm final days & time range with client
  supportHours: 'Monday – Saturday, 9:00 AM – 6:30 PM IST',

  director: {
    name: 'Pankaj Kumar Rungta',
    title: 'Director',
    credentials: 'BE (Civil), MIE, Chart Eng.',
    registrations: 'MIBC • MIOV • MIRC • PBMC Regd.',
    phone: '+91 83401 96153',
  },

  hq: {
    label: 'CORPORATE HEADQUARTERS',
    title: 'Bhubaneswar Corporate Office',
    addressLine1: '2nd Floor, Snowdrop Building',
    addressLine2: 'Plot No. 4, Jharpada, Cuttack Road',
    cityLine: 'Bhubaneswar, Odisha – 751006',
    fullAddress:
      '2nd Floor, Snowdrop Building, Plot No. 4, Jharpada, Cuttack Road, Bhubaneswar, Odisha – 751006',
    phones: ['+91 83401 96153', '+91 83401 96153'],
    email: 'info@neevevara.com',
    mapEmbedUrl:
      'https://www.google.com/maps?q=2nd+Floor,+Snowdrop+Building,+Plot+No.+4,+Jharpada,+Cuttack+Road,+Bhubaneswar,+Odisha+751006&output=embed',
    directionsUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Snowdrop+Building+Jharpada+Cuttack+Road+Bhubaneswar+751006',
  },

  branches: [
    {
      id: 'odisha',
      badge: 'ODISHA REGIONAL OFFICE',
      title: 'Odisha Civil Engineering Directorate',
      accentClass: 'text-[#07558F]',
      footerTitleKey: 'footer.odishaHq',
      addressLines: [
        '3rd Floor, Block A, Radianz Complex',
        'Plot No. 2471, Near Field Toyota',
        'Nuagarh, Telengapetha, Cuttack – 754001',
      ],
      fullAddress:
        '3rd Floor, Block A, Radianz Complex, Plot No. 2471, Near Field Toyota, Nuagarh, Telengapetha, Cuttack – 754001',
      description:
        'Oversees central engineering design, heavy machinery fleet, concrete quality laboratory, and state-wide infrastructure works.',
      phones: [
        {
          label: 'Phone',
          value: '+91 83401 96153',
          href: 'tel:+918340196153',
        },
      ],
      email: 'odisha.hq@neevevara.com',
      directionsUrl:
        'https://www.google.com/maps/dir/?api=1&destination=Radianz+Complex+Telengapetha+Cuttack+754001',
    },
    {
      id: 'andaman',
      badge: 'ANDAMAN REGIONAL CELL',
      title: 'Marine & Coastal Directorate',
      accentClass: 'text-[#075638]',
      footerTitleKey: 'footer.andamanCell',
      addressLines: [
        '75 JN Road, Haddo, Post Box No. 663',
        'Port Blair – 744102, A & N Islands',
      ],
      fullAddress:
        '75 JN Road, Haddo, Post Box No. 663, Port Blair – 744102, A & N Islands',
      description:
        'Manages coastal defense seawalls, deep piling in marine subgrades, and seismic Zone-V ductile residential undertakings.',
      phones: [
        {
          label: 'Phone',
          value: '+91 83401 96153',
          href: 'tel:+918340196153',
        },
        {
          label: 'Mobile',
          value: '+91 83401 96153',
          href: 'tel:+918340196153',
        },
      ],
      email: 'andaman@neevevara.com',
      directionsUrl:
        'https://www.google.com/maps/dir/?api=1&destination=75+JN+Road+Haddo+Port+Blair+744102',
    },
    {
      id: 'kolkata',
      badge: 'BENGAL COMMERCIAL CELL',
      title: 'Kolkata Regional Office',
      accentClass: 'text-[#B9923B]',
      footerTitleKey: 'footer.kolkataCell',
      addressLines: [
        '31, Giri Babu Lane, 1st Floor, Room No. 8B',
        'Kolkata, West Bengal – 700012',
      ],
      fullAddress:
        '31, Giri Babu Lane, 1st Floor, Room No. 8B, Kolkata, West Bengal – 700012',
      description:
        'Manages commercial tower contracting, institutional developer coordination, and supply-chain logistics for heavy construction materials.',
      phones: [
        {
          label: 'Phone',
          value: '+91 83401 96153',
          href: 'tel:+918340196153',
        },
        {
          label: 'Mobile',
          value: '+91 83401 96153',
          href: 'tel:+918340196153',
        },
      ],
      email: 'kolkata@neevevara.com',
      directionsUrl:
        'https://www.google.com/maps/dir/?api=1&destination=31+Giri+Babu+Lane+Kolkata+700012',
    },
  ],
};