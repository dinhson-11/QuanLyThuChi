package com.thuchi.common;

/** Vietnamese money formatting, independent of the JVM default locale: {@code 1.234.567đ}. */
public final class Money {

	private Money() {
	}

	public static String format(long amount) {
		String digits = Long.toString(amount);
		boolean negative = digits.startsWith("-");
		if (negative) {
			digits = digits.substring(1);
		}
		StringBuilder out = new StringBuilder(digits.length() + digits.length() / 3 + 2);
		if (negative) {
			out.append('-');
		}
		int firstGroup = digits.length() % 3;
		if (firstGroup > 0) {
			out.append(digits, 0, firstGroup);
		}
		for (int i = firstGroup; i < digits.length(); i += 3) {
			if (i > 0) {
				out.append('.');
			}
			out.append(digits, i, i + 3);
		}
		return out.append('đ').toString();
	}

}
