const fs = require('fs');
const path = require('path');

function parseCSV(content) {
  const rows = [];
  let row = [];
  let field = '';
  let insideQuote = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const nextChar = content[i + 1];

    if (char === '"') {
      if (insideQuote && nextChar === '"') {
        field += '"';
        i++; // skip next quote
      } else {
        insideQuote = !insideQuote;
      }
    } else if (char === ',' && !insideQuote) {
      row.push(field.trim());
      field = '';
    } else if ((char === '\r' || char === '\n') && !insideQuote) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  if (rows.length === 0) return [];

  const rawHeaders = rows[0];
  const headers = rawHeaders.map(h => h.replace(/\r?\n/g, ' ').trim());
  const projects = [];

  const mapMaterials = {
    "58ft_Structure": "poles58",
    "45ft_Structure": "poles45",
    "36ft_Structure": "poles36",
    "31ft_Structure": "poles31",
    "HT_Spun_Pole": "spunPolesHT",
    "LT_Spun_Pole": "spunPolesLT",
    "Ospray_Conductor": "conductorOspray",
    "DOG_Conductor": "conductorDog",
    "Rabbit_Conductor": "conductorRabbit",
    "ANT_LT_Conductor": "conductorAntLt",
    "WASP_Conductor": "conductorWasp",
    "WASP_Insulated_Conductor": "conductorWaspInsulated",
    "WASP\nInsulated_Conductor": "conductorWaspInsulated",
    "Wasp_Insulated_Conductor": "conductorWaspInsulated",
    "Wasp Insulated_Conductor": "conductorWaspInsulated",
    "ANT_HT_Conductor": "conductorAntHt",
    "GNAT_Conductor": "conductorGnat",
    "25_KVA": "transformer25",
    "50_KVA": "transformer50",
    "100_KVA": "transformer100",
    "200_KVA": "transformer200",
    "Steel_X_Arm": "steelXArm",
    "Stay_Rod": "stayRod",
    "D-Shackle": "dShackle",
    "Disc_Insulator": "discInsulator",
    "_Pin_Insulator": "pinInsulator",
    "Fog_Insulator": "fogInsulator",
    "Earth_Rod": "earthRod",
    "Dead_End_Clamp": "deadEndClamp",
    "Eye_Nut": "eyeNut",
    "PG_Connector": "pgConnector",
    "2\"_Nut": "nut2",
    "2\"\"_Nut": "nut2",
    "14\"_Nut2": "nut14",
    "14\"\"_Nut2": "nut14",
    "6\"_Nut3": "nut6",
    "6\"\"_Nut3": "nut6",
    "Double_Arming_Nuts": "doubleArmingNuts",
    "Ankle_Shakle": "ankleShackle",
    "D_Shakle": "dShakleCol",
    "VCB": "vcb",
    "500_MCM_Cable": "cable500Mcm",
    "Indoor_Kit": "indoorKit",
    "Outdoor_Kits": "outdoorKit"
  };

  for (let i = 1; i < rows.length; i++) {
    const cells = rows[i];
    if (!cells || cells.length < 2) continue;

    // Helper map
    const getCell = (keys, fallback) => {
      const idx = headers.findIndex(h => keys.some(k => {
        const cleanH = h.toLowerCase().replace(/[\s\n\r_]+/g, '').replace(/[^a-z0-9]/g, '');
        const cleanK = k.toLowerCase().replace(/[\s\n\r_]+/g, '').replace(/[^a-z0-9]/g, '');
        return cleanH === cleanK;
      }));
      if (idx !== -1 && cells[idx] !== undefined) {
        return cells[idx].replace(/^["']|["']$/g, '');
      }
      return fallback;
    };

    const cleanNumber = (val) => {
      if (!val) return 0;
      const parsed = parseFloat(val.replace(/[^0-9.-]/g, ''));
      return isNaN(parsed) ? 0 : parsed;
    };

    const categoryRaw = getCell(['category', 'type'], 'HT');
    const name = getCell(['project', 'name', 'title'], 'Unnamed Scheme');
    const taluka = getCell(['taluka', 'town'], 'MPK');
    const district = getCell(['district', 'region'], 'MPK');
    const estimate = cleanNumber(getCell(['estimate', 'amount', 'cost'], '0'));
    const jobOrder = getCell(['job_order', 'job_order_no'], '');
    const contractAmount = getCell(['contract_amount'], '');
    const workOrderDate = getCell(['work_order_issue_date', 'work_order_date'], '');
    const contractor = getCell(['contractor'], 'B/End');
    const year = getCell(['year'], '2025-2026');
    const sanctionDate = getCell(['sanction_date'], '');
    const legislator = getCell(['legislator'], '');
    const lsName = getCell(['ls'], '');
    
    const subDivRaw = getCell(['sub-division', 'subdivision'], 'Mithi');
    let subDivision = 'Mithi';
    const sLower = subDivRaw.toLowerCase();
    if (sLower.includes('mpk')) subDivision = 'MPK';
    else if (sLower.includes('mithi') || sLower.includes('thar')) subDivision = 'Mithi';
    else if (sLower.includes('thatta') || sLower.includes('sujawal')) subDivision = 'Thatta';
    else if (sLower.includes('kotri') || sLower.includes('jamshoro')) subDivision = 'Kotri';

    const prog = getCell(['program', 'prog'], 'ELR');
    const progressText = getCell(['progress'], '10%');
    const physicalProgress = parseInt(progressText.replace(/[^0-9]/g, '')) || 10;
    const completedMonth = getCell(['completed_month'], '');
    const schedule = getCell(['schedule'], '03-2026');
    const delayReason = getCell(['delay_reason', 'reason_for_delay', 'remarks'], '');
    const statusText = getCell(['status'], 'Under Progress');

    let status = 'Under Progress';
    const sTextLower = statusText.toLowerCase();
    if (sTextLower.includes('completed')) status = 'Completed';
    else if (sTextLower.includes('material')) status = 'Material Required';
    else if (sTextLower.includes('release')) status = 'Under Release';
    else if (sTextLower.includes('revision') || sTextLower.includes('revised')) status = 'Under Revision';
    else if (sTextLower.includes('disputed')) status = 'Disputed';
    else if (sTextLower.includes('row')) status = 'ROW Issue';
    else if (sTextLower.includes('to be revised')) status = 'To be revised';

    const materials = {};

    // Loop through all mapMaterials keys and populate metrics
    Object.keys(mapMaterials).forEach(csvKey => {
      const tsKey = mapMaterials[csvKey];
      // Headers of shape CSVKey_Scope, CSVKey_Drawn, CSVKey_Installed, CSVKey_Required
      const scopeVal = cleanNumber(getCell([`${csvKey}_Scope`], '0'));
      const drawnVal = cleanNumber(getCell([`${csvKey}_Drawn`], '0'));
      const instVal = cleanNumber(getCell([`${csvKey}_Installed`], '0'));
      const reqVal = cleanNumber(getCell([`${csvKey}_Required`], '0'));

      if (scopeVal > 0 || drawnVal > 0 || instVal > 0 || reqVal > 0) {
        materials[tsKey] = {
          scope: scopeVal,
          drawn: drawnVal,
          installed: instVal,
          required: reqVal
        };
      }
    });

    projects.push({
      id: `p-${i < 10 ? '0' + i : i}`,
      category: categoryRaw,
      name,
      taluka,
      district,
      estimatedApprovedAmount: estimate,
      jobOrderNo: jobOrder || undefined,
      contractAmount: contractAmount || undefined,
      workOrderDate: workOrderDate || undefined,
      contractor,
      year,
      sanctionDate: sanctionDate || undefined,
      legislator: legislator || undefined,
      nameOfLS: lsName || undefined,
      subDivision,
      prog,
      physicalProgress,
      completionMonth: completedMonth || undefined,
      scheduleForCompletion: schedule || undefined,
      reasonForDelay: delayReason || undefined,
      statusText: delayReason || statusText,
      status,
      materials
    });
  }

  return projects;
}

// Read raw pasted data
const csvFilePath = path.join(__dirname, 'src', 'hesco_ledger.csv');
if (fs.existsSync(csvFilePath)) {
  const content = fs.readFileSync(csvFilePath, 'utf8');
  const parsed = parseCSV(content);
  fs.writeFileSync(path.join(__dirname, 'src', 'projectsData.json'), JSON.stringify(parsed, null, 2), 'utf8');
  console.log(`Parsing completed successfully. Wrote ${parsed.length} projects to src/projectsData.json`);
} else {
  console.error("hesco_ledger.csv file not found in src/");
}
