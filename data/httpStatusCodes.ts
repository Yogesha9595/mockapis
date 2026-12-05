/**
 * Content for /http-status-codes. Meanings follow RFC 9110 (HTTP Semantics)
 * unless another RFC is named in `spec`.
 */

export type StatusCode = {
  code: number
  name: string
  /** What the status means */
  meaning: string
  /** Practical guidance: when an API sends it, or what a client should do */
  use: string
  spec?: string
}

export type StatusClass = { range: string; title: string; summary: string; codes: StatusCode[] }

export const statusClasses: StatusClass[] = [
  {
    range: "1xx",
    title: "Informational",
    summary:
      "Interim responses sent before the final one. Most application code never sees them, because HTTP libraries handle them internally.",
    codes: [
      {
        code: 100,
        name: "Continue",
        meaning: "The server has received the request headers and the client may send the body.",
        use: "Sent when a client asks with Expect: 100-continue before uploading a large body, so it can stop early if the server would reject it anyway.",
      },
      {
        code: 101,
        name: "Switching Protocols",
        meaning: "The server agrees to switch to the protocol the client asked for in the Upgrade header.",
        use: "Seen when a browser opens a WebSocket connection: the HTTP request is upgraded and the connection then carries WebSocket frames.",
      },
      {
        code: 103,
        name: "Early Hints",
        meaning: "Preliminary headers, usually Link headers, sent while the server is still preparing the final response.",
        use: "Lets the browser start preloading CSS, fonts or scripts before the HTML arrives.",
        spec: "RFC 8297",
      },
    ],
  },
  {
    range: "2xx",
    title: "Success",
    summary: "The request was received, understood and accepted. Which 2xx code you choose tells the client what happened.",
    codes: [
      {
        code: 200,
        name: "OK",
        meaning: "The request succeeded and the response body contains the result.",
        use: "The default for a successful GET, and for a PUT, PATCH or POST that returns the updated resource or a result.",
      },
      {
        code: 201,
        name: "Created",
        meaning: "The request succeeded and created one or more new resources.",
        use: "Return it from a POST that creates something, with a Location header pointing to the new resource and usually the resource in the body.",
      },
      {
        code: 202,
        name: "Accepted",
        meaning: "The request was accepted for processing, but the processing has not finished.",
        use: "Use it for queued or long-running work such as exports and video processing, and return a URL the client can poll for the status.",
      },
      {
        code: 204,
        name: "No Content",
        meaning: "The request succeeded and there is deliberately no response body.",
        use: "Common for DELETE and for updates where the client doesn't need anything back. A 204 response must not include a body.",
      },
      {
        code: 206,
        name: "Partial Content",
        meaning: "The server is returning only the byte ranges the client asked for with a Range header.",
        use: "Used for resumable downloads and video seeking. The Content-Range header says which part of the file is included.",
      },
    ],
  },
  {
    range: "3xx",
    title: "Redirection",
    summary: "The client must take another step, usually requesting a different URL given in the Location header.",
    codes: [
      {
        code: 301,
        name: "Moved Permanently",
        meaning: "The resource has a new permanent URL.",
        use: "Use it for permanent URL changes on websites; search engines transfer ranking signals to the new URL. Clients may change a POST into a GET when following it.",
      },
      {
        code: 302,
        name: "Found",
        meaning: "The resource is temporarily at a different URL.",
        use: "A temporary redirect, for example to a login page. Like 301, clients may switch POST to GET, which is why 307 exists.",
      },
      {
        code: 303,
        name: "See Other",
        meaning: "The result is available at another URL, which must be fetched with GET.",
        use: "The classic response after a form POST (the Post/Redirect/Get pattern), so refreshing the page doesn't submit the form again.",
      },
      {
        code: 304,
        name: "Not Modified",
        meaning: "The cached copy the client has is still valid, so no body is sent.",
        use: "Returned to conditional requests with If-None-Match (ETag) or If-Modified-Since. It saves bandwidth and is a sign caching works.",
      },
      {
        code: 307,
        name: "Temporary Redirect",
        meaning: "A temporary redirect where the client must repeat the same method and body.",
        use: "Choose it over 302 when a POST or PUT must stay a POST or PUT at the new URL.",
      },
      {
        code: 308,
        name: "Permanent Redirect",
        meaning: "A permanent redirect where the client must repeat the same method and body.",
        use: "The method-preserving version of 301, suited to APIs that move an endpoint permanently.",
      },
    ],
  },
  {
    range: "4xx",
    title: "Client errors",
    summary:
      "The request has a problem the client can fix: bad input, missing credentials, or asking for something that doesn't exist. Retrying the same request unchanged will usually fail again.",
    codes: [
      {
        code: 400,
        name: "Bad Request",
        meaning: "The server can't process the request because it is malformed.",
        use: "Use it for broken syntax: invalid JSON, a missing required header, or a query parameter of the wrong type. Say in the body what is wrong.",
      },
      {
        code: 401,
        name: "Unauthorized",
        meaning: "The request lacks valid authentication credentials.",
        use: "Despite its name, it means unauthenticated: no token, an expired token or a bad signature. Include a WWW-Authenticate header; the client should log in or refresh its token.",
      },
      {
        code: 402,
        name: "Payment Required",
        meaning: "Reserved for future use by the HTTP standard.",
        use: "Some APIs use it when a plan's quota is used up or a subscription has lapsed, but there is no standard behaviour behind it.",
      },
      {
        code: 403,
        name: "Forbidden",
        meaning: "The server understood who the client is, but refuses the request.",
        use: "The user is authenticated but not allowed, such as a non-admin calling an admin endpoint. Logging in again won't help.",
      },
      {
        code: 404,
        name: "Not Found",
        meaning: "The server has no resource at this URL, or won't reveal that it exists.",
        use: "Return it for unknown IDs and routes. APIs also return 404 instead of 403 to avoid confirming that a private resource exists.",
      },
      {
        code: 405,
        name: "Method Not Allowed",
        meaning: "The URL exists, but doesn't support this HTTP method.",
        use: "For example DELETE on a read-only collection. The response must include an Allow header listing the supported methods.",
      },
      {
        code: 406,
        name: "Not Acceptable",
        meaning: "The server can't produce a response in any format the Accept header allows.",
        use: "Seen when a client sends Accept: application/xml to an API that only produces JSON.",
      },
      {
        code: 408,
        name: "Request Timeout",
        meaning: "The client took too long to send the complete request.",
        use: "Servers send it on idle connections. It is safe for the client to send the request again on a new connection.",
      },
      {
        code: 409,
        name: "Conflict",
        meaning: "The request conflicts with the current state of the resource.",
        use: "Use it for duplicate usernames, version conflicts in optimistic locking, or a state change that isn't allowed, such as cancelling a shipped order.",
      },
      {
        code: 410,
        name: "Gone",
        meaning: "The resource existed but has been removed permanently, with no forwarding address.",
        use: "Tells clients and search engines to stop asking, which is clearer than 404 for retired API versions and deleted content.",
      },
      {
        code: 411,
        name: "Length Required",
        meaning: "The server requires a Content-Length header and the request didn't send one.",
        use: "Mostly seen with simple upload endpoints that refuse chunked request bodies.",
      },
      {
        code: 412,
        name: "Precondition Failed",
        meaning: "A condition in the request headers, such as If-Match, was not met.",
        use: "The safe way to prevent lost updates: the client sends the ETag it last saw and gets 412 if someone else changed the resource since.",
      },
      {
        code: 413,
        name: "Content Too Large",
        meaning: "The request body is larger than the server is willing to process.",
        use: "Returned for oversized uploads. Document the size limit, and optionally send Retry-After if the limit is temporary.",
      },
      {
        code: 414,
        name: "URI Too Long",
        meaning: "The URL is longer than the server will accept.",
        use: "Usually caused by putting large data in a query string. Move it into a POST body instead.",
      },
      {
        code: 415,
        name: "Unsupported Media Type",
        meaning: "The server refuses the request body's format.",
        use: "Typical when JSON is sent without Content-Type: application/json, or a form is posted to an endpoint that only accepts JSON.",
      },
      {
        code: 418,
        name: "I'm a teapot",
        meaning: "An April Fools' joke from the Hyper Text Coffee Pot Control Protocol.",
        use: "Not a real HTTP error. Some servers use it as an easter egg or to reject bots; don't use it in an API.",
        spec: "RFC 2324",
      },
      {
        code: 422,
        name: "Unprocessable Content",
        meaning: "The request is well-formed, but its content fails validation.",
        use: "The usual choice for validation errors: valid JSON where an email is invalid or a required field is empty. List each failing field in the body.",
      },
      {
        code: 425,
        name: "Too Early",
        meaning: "The server won't process a request that might be replayed.",
        use: "Related to TLS 1.3 early data (0-RTT). Rare outside CDNs and load balancers.",
        spec: "RFC 8470",
      },
      {
        code: 428,
        name: "Precondition Required",
        meaning: "The server requires the request to be conditional.",
        use: "Forces clients to send If-Match on updates, so they can't overwrite changes they never saw.",
        spec: "RFC 6585",
      },
      {
        code: 429,
        name: "Too Many Requests",
        meaning: "The client has sent too many requests in a given time (rate limiting).",
        use: "Send a Retry-After header. Clients should back off and retry later, ideally with exponential backoff and jitter.",
        spec: "RFC 6585",
      },
      {
        code: 431,
        name: "Request Header Fields Too Large",
        meaning: "The headers, or a single header, are too large.",
        use: "Often caused by a build-up of large cookies. Clearing cookies for the site usually fixes it.",
        spec: "RFC 6585",
      },
      {
        code: 451,
        name: "Unavailable For Legal Reasons",
        meaning: "The resource can't be served because of a legal demand.",
        use: "Used for content blocked by a court order or government request, for example in a particular country.",
        spec: "RFC 7725",
      },
    ],
  },
  {
    range: "5xx",
    title: "Server errors",
    summary:
      "The server failed to handle a request that may have been valid. These are the server operator's problem; clients can often retry safe requests later.",
    codes: [
      {
        code: 500,
        name: "Internal Server Error",
        meaning: "The server hit an unexpected condition, usually an unhandled exception.",
        use: "The catch-all for bugs. Log the details on the server and return only a generic message and a request ID to the client, never a stack trace.",
      },
      {
        code: 501,
        name: "Not Implemented",
        meaning: "The server doesn't support the functionality needed to fulfil the request.",
        use: "Means the server doesn't recognise the method at all. For a method a specific URL doesn't support, use 405.",
      },
      {
        code: 502,
        name: "Bad Gateway",
        meaning: "A gateway or proxy received an invalid response from the server behind it.",
        use: "Seen from Nginx, a load balancer or a CDN when the application crashed, closed the connection or returned garbage.",
      },
      {
        code: 503,
        name: "Service Unavailable",
        meaning: "The server is temporarily unable to handle the request.",
        use: "Use it for maintenance and overload, with a Retry-After header. Search engines treat a short 503 as temporary and keep the page indexed.",
      },
      {
        code: 504,
        name: "Gateway Timeout",
        meaning: "A gateway or proxy didn't get a response from the server behind it in time.",
        use: "The application is too slow or stuck. Check slow database queries and upstream calls, or move the work to a background job and return 202.",
      },
      {
        code: 507,
        name: "Insufficient Storage",
        meaning: "The server can't store what it needs to complete the request.",
        use: "Comes from WebDAV, and is occasionally used by storage APIs when a disk or quota is full.",
        spec: "RFC 4918",
      },
      {
        code: 511,
        name: "Network Authentication Required",
        meaning: "The client must authenticate to get network access.",
        use: "Sent by captive portals, such as hotel or airport Wi-Fi login pages, not by the website you were trying to reach.",
        spec: "RFC 6585",
      },
    ],
  },
]

/** Pairs that are easy to mix up, answered directly. */
export const confusedPairs: { title: string; answer: string }[] = [
  {
    title: "401 vs 403",
    answer:
      "401 means the server doesn't know who you are: credentials are missing or invalid, and logging in may fix it. 403 means the server knows who you are and you still aren't allowed.",
  },
  {
    title: "400 vs 422",
    answer:
      "400 is for requests the server can't parse, such as broken JSON. 422 is for requests it can parse but whose values are invalid, such as an email address without an @.",
  },
  {
    title: "301 vs 302 vs 307 vs 308",
    answer:
      "301 and 308 are permanent and 302 and 307 are temporary. 307 and 308 guarantee that the method and body are kept, while with 301 and 302 a client may turn a POST into a GET.",
  },
  {
    title: "404 vs 410",
    answer:
      "404 says nothing is here right now, with no promise about the future. 410 says it was here and has been removed for good, so search engines drop it from their index sooner.",
  },
  {
    title: "502 vs 503 vs 504",
    answer:
      "All three often come from a proxy in front of your application. 502 means the application answered badly, 503 means the service is deliberately unavailable or overloaded, and 504 means the application didn't answer in time.",
  },
]

export const statusFaq: { question: string; answer: string }[] = [
  {
    question: "What are HTTP status codes?",
    answer:
      "Three-digit numbers a server returns with every HTTP response to say how the request went. The first digit gives the class: 1xx informational, 2xx success, 3xx redirection, 4xx client error and 5xx server error.",
  },
  {
    question: "Which status code should an API return for validation errors?",
    answer:
      "Most APIs use 422 Unprocessable Content when the request is well-formed but its values are invalid, and 400 Bad Request when it can't be parsed at all. Whichever you choose, return a body that names each invalid field.",
  },
  {
    question: "Should an error response have a JSON body?",
    answer:
      "Yes. The status code tells the client what kind of failure happened; the body should explain the specific problem. RFC 9457 (Problem Details) defines a standard JSON shape with type, title, status and detail fields.",
  },
  {
    question: "Which status codes are safe to retry automatically?",
    answer:
      "408, 429, 502, 503 and 504 are usually temporary, so retry them after a delay, respecting Retry-After when present. Retry only idempotent requests such as GET, PUT and DELETE, or POSTs protected by an idempotency key.",
  },
]
