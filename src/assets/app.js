const searchInput = document.querySelector("#plugin-search");
const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
const tableRows = Array.from(document.querySelectorAll("tbody tr"));
const resultsCount = document.querySelector("#results-count");

if (searchInput && filterButtons.length > 0 && tableRows.length > 0 && resultsCount) {
  let activeFilter = "all";

  const updateTable = () => {
    const query = searchInput.value.trim().toLowerCase();
    let visibleCount = 0;

    tableRows.forEach((row) => {
      const rowSearch = row.getAttribute("data-search") ?? "";
      const rowStatus = row.getAttribute("data-status") ?? "all";
      const matchesSearch = !query || rowSearch.includes(query);
      const matchesFilter = activeFilter === "all" || rowStatus === activeFilter;
      const isVisible = matchesSearch && matchesFilter;

      row.hidden = !isVisible;

      if (isVisible) {
        visibleCount += 1;
      }
    });

    resultsCount.textContent = `Showing ${visibleCount} of ${tableRows.length} plugins`;
  };

  searchInput.addEventListener("input", updateTable);

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.getAttribute("data-filter") ?? "all";

      filterButtons.forEach((candidate) => {
        candidate.classList.toggle("is-active", candidate === button);
      });

      updateTable();
    });
  });

  updateTable();
}

