# DevCard Walkthrough Preparation

## Architecture

- `index.html` provides accessible page structure and the dashboard's named UI elements.
- `css/style.css` provides the responsive dark/light themes and component styling.
- `js/api.js` validates and requests the GitHub profile and public repositories, paginates safely, and normalizes API errors.
- `js/app.js` handles search interactions, request cancellation, rendering, loading and error states, and event wiring.
- `js/utils.js` contains pure repository sorting, language calculations, number formatting, and external URL validation.
- `js/charts.js` renders the primary-language legend safely using DOM nodes and text content.
- `js/storage.js` contains the small LocalStorage preference and recent-search helpers.
- `tests/` contains mocked API and pure utility tests.

## How the main pieces work

### GitHub REST API and Fetch

The browser sends HTTPS GET requests to GitHub's public REST API. Fetch returns a Promise for a `Response`; `response.ok` is checked before JSON data is processed. `async`/`await` keeps this asynchronous code readable while `try`/`catch` handles failures.

The profile endpoint is `https://api.github.com/users/USERNAME`. Repositories use `https://api.github.com/users/USERNAME/repos?per_page=100&page=N`. Results are requested sequentially in pages, up to 1,000 repositories. A short page ends pagination early. If a later page fails, already fetched repositories are kept, but the dashboard clearly reports partial aggregates.

### Loading, errors, and search races

Submitting a valid search displays a spinner and disables the submit button. Starting another lookup aborts the earlier request; a request ID also guards rendering in case a response finishes during cancellation. HTTP status codes are converted to friendly not-found, rate-limit, or server messages. Network failures get a connection message. Rate-limit reset metadata is displayed when GitHub includes it. The app does not automatically retry.

### Repository sorting and language calculation

The sort helper makes a copy of the input list, then orders by star count, fork count, update timestamp, or case-insensitive repository name. The UI displays the first six after sorting.

For each repository that has a non-empty GitHub `language` value, the app increases that language's repository count. The percentage is `language repository count / all repositories with a detected language × 100`. Repositories with no language are left out of the denominator. This is a distribution of repositories, not lines of code.

### LocalStorage

Recent successful searches are stored as a JSON list, most recent first, deduplicated case-insensitively and capped at five. The theme is stored as the string `dark` or `light`. Storage exceptions are handled so they do not prevent searching or changing the current theme.

## 15 walkthrough questions

1. **What does DevCard do?**  
   It looks up public GitHub profile and repository data and presents it as a responsive dashboard.

2. **Does it need a GitHub token?**  
   No. It requests public API endpoints without authentication.

3. **What is Fetch?**  
   A browser API for making asynchronous network requests and receiving responses.

4. **Why use async/await?**  
   It makes Promise-based API code easier to read and lets errors be handled with `try`/`catch`.

5. **How do you know an HTTP request succeeded?**  
   The code checks `response.ok` before reading the response JSON.

6. **What does the loading spinner communicate?**  
   The browser is waiting for GitHub responses and the profile is not ready yet.

7. **How are older searches prevented from replacing newer results?**  
   The previous request is aborted and a monotonically increasing request ID guards rendering.

8. **How does repository pagination work?**  
   The API returns at most 100 results per page. DevCard requests the next page only if the previous page was full and more repositories are expected.

9. **Why cap pagination?**  
   To keep the number of unauthenticated API calls and the wait time bounded. Incomplete totals are explicitly marked partial.

10. **How are the top repositories selected?**  
    All fetched repositories are sorted with the selected rule; the first six are displayed.

11. **How is the language chart calculated?**  
    It counts repositories by primary language and divides each count by the total with a detected language.

12. **Does a language percentage show lines of code?**  
    No. It represents the share of repositories, with each repository counted once.

13. **What is an API rate limit?**  
    A cap on requests in a time window. Public unauthenticated API limits are lower than authenticated limits.

14. **What is stored in LocalStorage?**  
    Up to five successful recent usernames and the selected color theme.

15. **How can the dashboard be deployed?**  
    It is static HTML, CSS, and JavaScript, so it can be served from Vercel or GitHub Pages without a build or backend.

## Personal reflection template

Complete this in your own words after you have built and tested the project:

> In this project, I learned ____. One challenge I encountered was ____, and I addressed it by ____. I am most proud of ____. If I had more time, I would improve ____. I tested the application by ____.

Only describe work and tests you actually completed.

## Before your walkthrough or submission

- Search several real usernames, including one with no public repositories if available.
- Try an empty and an unknown username and confirm the friendly messages.
- Check light/dark mode, history, and sorting.
- Check at a narrow mobile width and a desktop width.
- Capture genuine screenshots only after testing your own deployed or local app.
- Write the LinkedIn post and personal reflection yourself; tag Ascent Labs and include `#AscentLabs`.
