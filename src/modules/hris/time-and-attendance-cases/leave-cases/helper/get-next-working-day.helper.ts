  export function getNextWorkingDay(date: Date): Date {
    const returnDate = new Date(date);

    // Start from the day after the last leave date
    returnDate.setUTCDate(returnDate.getUTCDate() + 1);

    // 0 = Sunday, 6 = Saturday
    while (
      returnDate.getUTCDay() === 0 
    //   ||
    //   returnDate.getUTCDay() === 6
    ) {
      returnDate.setUTCDate(returnDate.getUTCDate() + 1);
    }

    return returnDate;
  }