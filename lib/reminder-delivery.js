export function allDelivered(results, expectedRecipients) {
  return Number.isInteger(expectedRecipients)
    && expectedRecipients > 0
    && results.length === expectedRecipients
    && results.every((delivered) => delivered === true);
}
