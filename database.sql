/* Creates the table for user login/signup */
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

/* Creates the table for the Lost & Found feature */
CREATE TABLE lost_items (
    item_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id),
    item_name VARCHAR(100) NOT NULL,
    description TEXT,
    location_found VARCHAR(255),
    image_url VARCHAR(255),
    contact_info VARCHAR(255),      
    status VARCHAR(50) DEFAULT 'unclaimed', 
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE market_items (
    market_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id),
    item_name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    image_url VARCHAR(255),
    contact_email VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'available', 
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);