(() => {
  const input = document.getElementById("estimate-tokens");
  const result = document.getElementById("estimate-result");
  if (!input || !result) return;

  const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  function updateEstimate() {
    const tokens = Number(input.value);
    if (!Number.isSafeInteger(tokens) || tokens < 100000 || tokens % 100 !== 0) {
      result.textContent = "Enter at least 100,000 tokens in groups of 100.";
      return;
    }
    result.textContent = `Estimated value ${usd.format(tokens / 10000)} USD`;
  }
  input.addEventListener("input", updateEstimate);
  updateEstimate();
})();
