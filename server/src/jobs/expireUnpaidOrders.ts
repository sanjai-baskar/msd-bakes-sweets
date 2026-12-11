import { expireUnpaidUpiOrders } from '../services/orderService';
import { logger } from '../utils/logger';

let timer: NodeJS.Timeout | null = null;

export function startExpireUnpaidOrdersJob(): void {
  if (timer) return;
  timer = setInterval(async () => {
    try {
      await expireUnpaidUpiOrders();
    } catch (err) {
      logger.error({ err }, 'Failed running expireUnpaidUpiOrders job');
    }
  }, 60 * 1000);
  timer.unref();
}

export function stopExpireUnpaidOrdersJob(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
