(function () {
  const COURSE_LINK_PATH = "/responsiveDashboard/api/course-link";
  const MESSAGE_TYPE = "txst-course-link-response";

  function isCourseLinkUrl(url) {
    try {
      return new URL(url, window.location.href).pathname === COURSE_LINK_PATH;
    } catch (_error) {
      return false;
    }
  }

  function emitCourseLink(url, payload) {
    window.postMessage(
      {
        source: "txst-degree-audit-course-locations",
        type: MESSAGE_TYPE,
        url: String(url),
        payload
      },
      window.location.origin
    );
  }

  if (window.fetch) {
    const originalFetch = window.fetch;

    window.fetch = async function (...args) {
      const response = await originalFetch.apply(this, args);
      const requestUrl = args[0] instanceof Request ? args[0].url : args[0];

      if (isCourseLinkUrl(requestUrl)) {
        response
          .clone()
          .json()
          .then((payload) => emitCourseLink(response.url || requestUrl, payload))
          .catch(() => {});
      }

      return response;
    };
  }

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__txstCourseLinkUrl = url;
    return originalOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    if (isCourseLinkUrl(this.__txstCourseLinkUrl)) {
      this.addEventListener("load", () => {
        try {
          emitCourseLink(
            this.responseURL || this.__txstCourseLinkUrl,
            JSON.parse(this.responseText)
          );
        } catch (_error) {}
      });
    }

    return originalSend.apply(this, args);
  };
})();
