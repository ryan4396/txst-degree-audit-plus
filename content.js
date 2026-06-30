(function () {
  const MESSAGE_TYPE = "txst-course-link-response";
  const COURSE_CACHE = new Map();
  const COURSE_FETCHES = new Set();
  let updateQueued = false;

  window.addEventListener("message", handleCourseLinkMessage);

  startObserver();

  document.addEventListener("DOMContentLoaded", addLocationColumns);

  function handleCourseLinkMessage(event) {
    if (event.source !== window || event.origin !== window.location.origin) {
      return;
    }

    const message = event.data;
    if (
      !message ||
      message.source !== "txst-degree-audit-course-locations" ||
      message.type !== MESSAGE_TYPE
    ) {
      return;
    }

    cacheCourseLinkPayload(message.url, message.payload);
  }

  function cacheCourseLinkPayload(url, payload) {
    if (!payload || !payload.courseInformation) {
      return;
    }

    for (const course of payload.courseInformation.courses || []) {
      const subjectCode = course.subjectCode || readQuery(url, "discipline");
      const courseNumber = course.courseNumber || readQuery(url, "number");
      const cacheKey = courseKey(subjectCode, courseNumber);

      COURSE_CACHE.set(cacheKey, course);
    }

    queueLocationUpdate();
  }

  function addLocationColumns() {
    updateQueued = false;

    ensureHb2504Links();

    for (const table of document.querySelectorAll("#sectionTable")) {
      const course = findCourseForTable(table);
      if (!course) {
        fetchCourseForTable(table);
        continue;
      }

      ensureLocationHeader(table);
      fillLocationCells(table, course);
    }
  }

  function fetchCourseForTable(table) {
    const courseInfo = readCourseInfoFromTable(table);
    if (!courseInfo) {
      return;
    }

    const cacheKey = courseKey(courseInfo.subjectCode, courseInfo.courseNumber);
    if (COURSE_CACHE.has(cacheKey) || COURSE_FETCHES.has(cacheKey)) {
      return;
    }

    COURSE_FETCHES.add(cacheKey);

    const url = `/responsiveDashboard/api/course-link?discipline=${encodeURIComponent(
      courseInfo.subjectCode
    )}&number=${encodeURIComponent(courseInfo.courseNumber)}&`;

    fetch(url, { credentials: "include" })
      .then((response) => response.json())
      .then((payload) => cacheCourseLinkPayload(url, payload))
      .catch(() => {})
      .finally(() => COURSE_FETCHES.delete(cacheKey));
  }

  function findCourseForTable(table) {
    const dialog = table.closest('[role="dialog"]') || document;
    const courseInfo = readCourseInfoFromTable(table);

    if (courseInfo) {
      const course = COURSE_CACHE.get(courseKey(courseInfo.subjectCode, courseInfo.courseNumber));
      if (course) {
        return course;
      }
    }

    const crns = Array.from(table.querySelectorAll('tbody td[data-label="sectionCrn"]'))
      .map((cell) => normalize(cell.textContent))
      .filter(Boolean);

    return Array.from(COURSE_CACHE.values()).find((cachedCourse) =>
      (cachedCourse.sections || []).some((section) =>
        crns.includes(normalize(section.courseReferenceNumber))
      )
    );
  }

  function readCourseInfoFromTable(table) {
    return readCourseInfoFromDialog(table.closest('[role="dialog"]') || document);
  }

  function readCourseInfoFromDialog(dialog) {
    const heading = dialog.querySelector("h2") && dialog.querySelector("h2").textContent;
    const headingMatch = (heading || "").match(/\b([A-Z]{2,5})\s+(\d{4}[A-Z]?)\b/);

    if (!headingMatch) {
      return null;
    }

    return {
      subjectCode: headingMatch[1],
      courseNumber: headingMatch[2]
    };
  }

  function ensureHb2504Links() {
    for (const dialog of document.querySelectorAll('[role="dialog"]')) {
      ensureHb2504Link(dialog);
    }
  }

  function ensureHb2504Link(dialog) {
    const heading = dialog.querySelector("h2");
    const courseInfo = readCourseInfoFromDialog(dialog);

    if (!heading || !courseInfo) {
      return;
    }

    const subjectCode = normalize(courseInfo.subjectCode);
    const courseNumber = normalize(courseInfo.courseNumber);
    const href = `https://hb2504.txst.edu/viewcourse.html#${subjectCode.toUpperCase()}${courseNumber.toUpperCase()}`;
    let link = dialog.querySelector(".txst-hb2504-link");

    if (!link) {
      link = document.createElement("a");
      link.className = "txst-hb2504-link";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      heading.insertAdjacentElement("afterend", link);
    }

    link.href = href;
    link.textContent = `${subjectCode.toUpperCase()} ${courseNumber.toUpperCase()} HB2504`;
  }

  function ensureLocationHeader(table) {
    const headerRow = table.querySelector("thead tr");
    if (!headerRow) {
      return;
    }

    const meetingHeader = headerRow.querySelector('[data-label="meeting"]');
    const seatsHeader = headerRow.querySelector('[data-label="seats"]');
    const locationHeader = ensureHeader(table, "location", "Location", meetingHeader);
    const datesHeader = ensureHeader(table, "dates", "Dates", meetingHeader);

    if (seatsHeader && seatsHeader.nextSibling) {
      if (locationHeader.previousElementSibling !== seatsHeader) {
        headerRow.insertBefore(locationHeader, seatsHeader.nextSibling);
      }

      if (datesHeader.previousElementSibling !== locationHeader) {
        headerRow.insertBefore(datesHeader, locationHeader.nextSibling);
      }
    }
  }

  function ensureHeader(table, label, text, classSource) {
    const headerRow = table.querySelector("thead tr");
    let header = headerRow.querySelector(`[data-label="${label}"]`);

    if (!header) {
      header = document.createElement("th");
      header.scope = "col";
      header.dataset.label = label;
      header.textContent = text;
      copyClasses(classSource, header);
      header.classList.add(`txst-${label}-header`);
      headerRow.appendChild(header);
    }

    return header;
  }

  function fillLocationCells(table, course) {
    const rows = table.querySelectorAll("tbody tr");

    for (const row of rows) {
      const crn = normalize(readCell(row, "sectionCrn"));
      const sectionNumber = normalize(readCell(row, "sectionSection"));
      const section = findSection(course, crn, sectionNumber);
      const location = getSectionLocation(section);
      const dateRange = getSectionDateRange(section);
      const meetingCell = row.querySelector('[data-label="sectionMeeting"]');
      const seatsCell = row.querySelector('[data-label="sectionSeats"]');
      const locationCell = ensureDataCell(row, "sectionLocation", meetingCell);
      const datesCell = ensureDataCell(row, "sectionDates", meetingCell);

      if (seatsCell && seatsCell.nextSibling && locationCell.previousElementSibling !== seatsCell) {
        row.insertBefore(locationCell, seatsCell.nextSibling);
      }

      if (datesCell.previousElementSibling !== locationCell) {
        row.insertBefore(datesCell, locationCell.nextSibling);
      }

      const displayLocation = location || "TBA";
      if (locationCell.textContent !== displayLocation) {
        locationCell.textContent = displayLocation;
      }

      const displayDateRange = dateRange || "TBA";
      if (datesCell.textContent !== displayDateRange) {
        datesCell.textContent = displayDateRange;
      }
    }
  }

  function ensureDataCell(row, label, classSource) {
    let cell = row.querySelector(`[data-label="${label}"]`);

    if (!cell) {
      cell = document.createElement("td");
      cell.dataset.label = label;
      copyClasses(classSource, cell);
      cell.classList.add(label === "sectionLocation" ? "txst-location-cell" : "txst-dates-cell");
      row.appendChild(cell);
    }

    return cell;
  }

  function findSection(course, crn, sectionNumber) {
    return (course.sections || []).find((section) => {
      const sectionCrn = normalize(section.courseReferenceNumber);
      const sequenceNumber = normalize(section.sequenceNumber);

      return sectionCrn === crn || (sectionNumber && sequenceNumber === sectionNumber);
    });
  }

  function getSectionLocation(section) {
    if (!section || !Array.isArray(section.meetings)) {
      return "";
    }

    const locations = section.meetings
      .map((meeting) => [meeting.buildingCode, meeting.roomCode].map(normalize).filter(Boolean).join(" "))
      .filter(Boolean);

    return Array.from(new Set(locations)).join(", ");
  }

  function getSectionDateRange(section) {
    if (!section || !Array.isArray(section.meetings)) {
      return "";
    }

    const ranges = section.meetings
      .map((meeting) => {
        const start = formatDate(meeting.startDate);
        const end = formatDate(meeting.endDate);

        if (start && end) {
          return `${start} - ${end}`;
        }

        return start || end;
      })
      .filter(Boolean);

    return Array.from(new Set(ranges)).join(", ");
  }

  function formatDate(value) {
    const text = normalize(value);
    const match = text.match(/^(\d{4})(\d{2})(\d{2})$/);

    if (!match) {
      return "";
    }

    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric"
    });
  }

  function readCell(row, label) {
    const cell = row.querySelector(`[data-label="${label}"]`);
    return cell ? cell.textContent : "";
  }

  function readQuery(url, key) {
    try {
      return new URL(url, window.location.href).searchParams.get(key) || "";
    } catch (_error) {
      return "";
    }
  }

  function courseKey(subjectCode, courseNumber) {
    return `${normalize(subjectCode).toUpperCase()}-${normalize(courseNumber).toUpperCase()}`;
  }

  function normalize(value) {
    return String(value || "").trim();
  }

  function copyClasses(source, target) {
    if (!source) {
      return;
    }

    for (const className of source.classList) {
      target.classList.add(className);
    }
  }

  function startObserver() {
    const root = document.documentElement || document;
    const observer = new MutationObserver(() => queueLocationUpdate());

    observer.observe(root, {
      childList: true,
      subtree: true
    });
  }

  function queueLocationUpdate() {
    if (updateQueued) {
      return;
    }

    updateQueued = true;
    window.setTimeout(addLocationColumns, 100);
  }
})();
