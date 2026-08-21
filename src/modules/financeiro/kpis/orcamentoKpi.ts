type SumPlannedPaymentsParams<TInstallment> = {
  installments: TInstallment[];
  inRange: (installment: TInstallment) => boolean;
  getPlannedAmount: (installment: TInstallment) => number;
};

export function sumPlannedPaymentsInRange<TInstallment>({
  installments,
  inRange,
  getPlannedAmount,
}: SumPlannedPaymentsParams<TInstallment>) {
  return installments.reduce((sum, installment) => {
    if (!inRange(installment)) {
      return sum;
    }

    return sum + Math.max(0, getPlannedAmount(installment));
  }, 0);
}
