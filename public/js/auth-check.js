(function() {
    const token = localStorage.getItem("token");

    
    const currentPage = window.location.pathname;

    if (!token && currentPage !== '/login.html' && currentPage !== '/signup.html') {
        
        window.location.replace("/login.html");
    }
})();